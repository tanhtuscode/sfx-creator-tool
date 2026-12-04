#!/usr/bin/env node
// Builds projects/night-bus.json: the UK Garage loop "Night Bus" expressed in the project format (per-note dB/ms/pan/send,
// per-instrument lag, swing, feel fingerprint), i.e. what an agent would write through the MCP tools.
//   node projects/build-night-bus.mjs && node engine/render.mjs projects/night-bus.json
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../engine/score.mjs";

const p = newProject({ name: "Night Bus", bpm: 132, bars: 16, swing: 0.58, key: "A minor", loop: true });
p.notes = "UK garage 2-step, 132 BPM. Form: 1-4 groove in | 5-8 sax hook | 9-12 breakdown, chops, riser | 13-16 drop + answer, Em7 turnaround into bar 1.";
p.reverb = { rt60: 0.9, wet: 0.28, bright: 6500, dark: 1800, darkTime: 0.3, predelay: 0.014 };
p.master = { lufs: -12.5, ceiling: -1, treble: 0.5, trebleHz: 8000, highpass: 28, ogg: 7 };
p.feel = { ms: 4, db: 0.8 };
p.sections = [{ name: "groove in", bar: 1, bars: 4 }, { name: "sax hook", bar: 5, bars: 4 }, { name: "breakdown", bar: 9, bars: 4 }, { name: "drop", bar: 13, bars: 4 }];
const STEP = 60 / 132 / 4;
const sec2steps = (s) => +(s / STEP).toFixed(3);

// ---------- instruments (file names from the shared CC0 cache; roots are measured real pitches) ----------
const samp = (file, root, cents) => ({ file, root, cents });
p.instruments = {
  drums: { type: "kit", lag: 0, gain: 0, send: 0.2, sounds: {
    kickSkin: { file: "BDrumNew_hit_v5_rr1_Sum", db: -9, len: 0.16, rel: 0.09, send: 0.03 },
    snareHard: { file: "Snare2_HitSN_v7_rr1_Mid", db: -4.5, pan: 0.05, send: 0.3 }, snareMid: { file: "Snare2_HitSN_v5_rr1_Mid", db: -4.5, pan: 0.05, send: 0.3 },
    snareTap: { file: "Snare2_taps_v4_rr1_Mid", db: -17, pan: 0.18, send: 0.25 }, rim: { file: "Snare2_stick_v1_rr1_Mid", db: -15, pan: -0.25, send: 0.3 },
    clap1: { file: "Clap_rr1", db: -9, pan: -0.12, send: 0.38 }, clap2: { file: "Clap_rr3", db: -9, pan: -0.12, send: 0.38 },
    hatC1: { file: "HiHat_HitC_v1_rr1_Mid", db: -15, pan: 0.3, send: 0.08, len: 0.3, rel: 0.1 }, hatC2: { file: "HiHat_HitC_v2_rr1_Mid", db: -15, pan: 0.3, send: 0.08, len: 0.3, rel: 0.1 },
    hatO: { file: "HiHat_HitO_rr1_Mid", db: -17, pan: 0.32, send: 0.12, len: 0.2, rel: 0.08 },
    shkUp: { file: "Mid_ShakerHighFaster_Up_rr1", db: -24, pan: -0.35, send: 0.05 }, shkDown: { file: "Mid_ShakerHighFaster_Down_rr2", db: -24, pan: -0.35, send: 0.05 } } },
  kick: { type: "kick", lag: 0, gain: -4, hz: 54, drop: 2.6, drive: 1.7, decay: 0.095, send: 0 },
  sub: { type: "sub", lag: -2, gain: -9.5, drop: 0.12, drive: 1.15, decayPerLen: 0.6, maxDecay: 0.45, send: 0 },
  fmBass: { type: "sampler", lag: -2, gain: -12.5, send: 0.02, rel: 0.05, samples: {
    C1: samp("FMPiano_C1_vl2", "C1", 1), E1: samp("FMPiano_E1_vl2", "E1", 1), "G#1": samp("FMPiano_G#1_vl2", "G#1", -1), C2: samp("FMPiano_C2_vl2", "C2", 0), E2: samp("FMPiano_E2_vl2", "E2", 1), "G#2": samp("FMPiano_G#2_vl2", "G#2", 1), C3: samp("FMPiano_C3_vl2", "C3", 0), E3: samp("FMPiano_E3_vl2", "E3", 1), "G#3": samp("FMPiano_G#3_vl2", "G#3", 1) } },
  piano: { type: "sampler", lag: 8, gain: -10.5, send: 0.3, rel: 0.18, samples: {
    A2: samp("GPiano_sus_A1_v3_rr1_Player", "A2", 1), C3: samp("GPiano_sus_C2_v3_rr1_Player", "C3", 9), E3: samp("GPiano_sus_E2_v3_rr1_Player", "E3", 1), "A#3": samp("GPiano_sus_A#2_v3_rr1_Player", "A#3", -1),
    C4: samp("GPiano_sus_C3_v3_rr1_Player", "C4", 4), D4: samp("GPiano_sus_D3_v3_rr1_Player", "D4", -6), E4: samp("GPiano_sus_E3_v3_rr1_Player", "E4", -5), "G#4": samp("GPiano_sus_G#3_v3_rr1_Player", "G#4", -6),
    C5: samp("GPiano_sus_C4_v3_rr1_Player", "C5", -5), D5: samp("GPiano_sus_D4_v3_rr1_Player", "D5", -6), E5: samp("GPiano_sus_E4_v3_rr1_Player", "E5", -5) } },
  fmKeys: { type: "sampler", lag: 12, gain: -18.5, send: 0.25, rel: 0.12, samples: {
    C3: samp("FMPiano_C3_vl2", "C3", 0), E3: samp("FMPiano_E3_vl2", "E3", 1), "G#3": samp("FMPiano_G#3_vl2", "G#3", 1), C4: samp("FMPiano_C4_vl2", "C4", 4), E4: samp("FMPiano_E4_vl2", "E4", -5), "G#4": samp("FMPiano_G#4_vl2", "G#4", -6), C5: samp("FMPiano_C5_vl2", "C5", -5) } },
  sax: { type: "sampler", lag: 18, gain: -8.5, pan: 0.12, send: 0.4, samples: {
    "A#4": samp("BrettTenor_NV_Main_A#3_vl3_rr1", "A#4", -1), C5: samp("BrettTenor_NV_Main_C4_vl3_rr1", "C5", -1), D5: samp("BrettTenor_NV_Main_D4_vl3_rr1", "D5", -6), E5: samp("BrettTenor_NV_Main_E4_vl3_rr1", "E5", -3), "A#5": samp("BrettTenor_NV_Main_A#4_vl3_rr1", "A#5", -1) } },
  saxChop: { type: "sampler", lag: 0, gain: -10, send: 0.45, att: 0.004, rel: 0.012, samples: {
    "A#4": samp("BrettTenor_NV_Main_A#3_vl3_rr1", "A#4", -1), C5: samp("BrettTenor_NV_Main_C4_vl3_rr1", "C5", -1), D5: samp("BrettTenor_NV_Main_D4_vl3_rr1", "D5", -6), E5: samp("BrettTenor_NV_Main_E4_vl3_rr1", "E5", -3), "A#5": samp("BrettTenor_NV_Main_A#4_vl3_rr1", "A#5", -1) } },
  clav: { type: "sampler", lag: 5, gain: -19, pan: -0.3, send: 0.2, rel: 0.03, samples: {
    C4: samp("Clavisynth_C2_vl3", "C4", 2), E4: samp("Clavisynth_E2_vl3", "E4", 7), "G#4": samp("Clavisynth_G#2_vl3", "G#4", 9), C5: samp("Clavisynth_C3_vl3", "C5", 2), E5: samp("Clavisynth_E3_vl3", "E5", -5), "G#5": samp("Clavisynth_G#3_vl3", "G#5", -6) } },
  vibes: { type: "sampler", lag: 10, gain: -20, pan: 0.4, send: 0.6, rel: 0.6, samples: { A5: samp("Vibes_soft_A4_v1_rr1_Main", "A5", -14), C6: samp("Vibes_soft_C5_v1_rr1_Main", "C6", -5), E6: samp("Vibes_soft_E5_v1_rr1_Main", "E6", 19) } },
  riser: { type: "riser", gain: -17, send: 0.5, from: 500, to: 7000 },
};
const T = (id, name, instrument, extra = {}) => { const t = { id, name, instrument, gain: 0, pan: 0, notes: [], ...extra }; p.tracks.push(t); return t; };
const tDrums = T("drums", "Drums", "drums"), tKick = T("kick", "Kick (designed)", "kick"), tSub = T("sub", "Sub", "sub"), tBass = T("bass", "FM bass", "fmBass");
const tPiano = T("piano", "Piano stabs", "piano"), tKeys = T("keys", "FM keys", "fmKeys"), tSax = T("sax", "Sax hook", "sax"), tChop = T("chops", "Sax chops", "saxChop");
const tClav = T("clav", "Clav riff", "clav"), tVib = T("vibes", "Vibes", "vibes"), tFx = T("fx", "Riser", "riser");
const add = (t, n) => t.notes.push(n);

// ---------- music helpers ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const tr = (n, s) => { const m = midi(n) + s; return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
const CHORDS = [
  { name: "Am9", root: "A1", voicing: ["C4", "E4", "G4", "B4"], color: "E5" },
  { name: "Fmaj9", root: "F1", voicing: ["A3", "C4", "E4", "G4"], color: "C5" },
  { name: "Dm9", root: "D2", voicing: ["F3", "A3", "C4", "E4"], color: "A4" },
  { name: "Em7", root: "E1", voicing: ["B3", "D4", "E4", "G4"], color: "B4" },
];
const chordOf = (bar) => CHORDS[(bar - 1) % 4];

// ---------- drums: K kicks, S snares, G ghosts, R rims, H closed hats, O open hats, X shaker ----------
const DRUM = {
  a: { K: [0, 10], S: [4, 12], G: [], R: [7], H: [2, 6, 10, 14], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  b: { K: [0, 10], S: [4, 12], G: [11], R: [15], H: [2, 6, 7, 10, 14], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  c: { K: [0, 7, 10], S: [4, 12], G: [], R: [], H: [2, 6, 10, 13, 14], O: [6], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  d: { K: [0, 10, 15], S: [4, 12], G: [11, 14], R: [7], H: [2, 6, 10, 14, 15], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  fill: { K: [0, 10], S: [4, 12], G: [9, 11, 13, 14, 15], R: [7], H: [2, 6, 10, 14], O: [14], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  hatsOnly: { K: [], S: [], G: [], R: [7], H: [2, 6, 10, 14], O: [6, 14], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  build: { K: [0, 10], S: [4, 12], G: [], R: [], H: [2, 6, 10, 14], O: [], X: [] },
};
function drums(bar, pat, g = 0) {
  const d = DRUM[pat];
  for (const s of d.K) { const acc = g + (s === 0 ? 0 : -1.5); add(tKick, { bar, step: s, note: "kick", db: acc }); add(tDrums, { bar, step: s, note: "kickSkin", db: acc }); }
  for (const s of d.S) { const acc = g + (s === 12 ? 0.5 : 0); add(tDrums, { bar, step: s, note: acc > -2 ? "snareHard" : "snareMid", db: acc, ms: 3 }); add(tDrums, { bar, step: s, note: bar % 2 ? "clap1" : "clap2", db: acc, ms: 9 }); }
  for (const s of d.G) add(tDrums, { bar, step: s, note: "snareTap", db: g, ms: 5 });
  for (const s of d.R) add(tDrums, { bar, step: s, note: "rim", db: g, ms: 3 });
  for (const s of d.H) add(tDrums, { bar, step: s, note: s % 2 ? "hatC1" : "hatC2", db: g + (s % 4 === 2 ? 0 : -4), ms: 6 });
  for (const s of d.O) add(tDrums, { bar, step: s, note: "hatO", db: g, ms: 7 });
  for (const s of d.X) add(tDrums, { bar, step: s, note: s % 2 ? "shkDown" : "shkUp", db: g + (s % 4 === 3 ? 2 : 0), ms: 4 });
}
// ---------- bass: [step, interval, len steps, dB] ----------
const BASS = {
  a: [[0, 0, 4, 0], [6, 12, 2, -3], [10, 0, 3, -0.5], [14, 7, 2, -4]],
  b: [[0, 0, 3, 0], [3, 12, 2, -3.5], [6, 0, 2, -2], [10, 0, 3, -0.5], [13, 10, 1, -5], [14, 12, 2, -3]],
  c: [[0, 0, 6, 0], [7, 0, 2, -2], [10, 0, 4, -0.5], [15, 12, 1, -5]],
  d: [[0, 0, 4, 0], [6, 12, 1, -4], [7, 10, 1, -4], [10, 0, 4, -0.5], [15, -2, 1, -3]],
  pedal: [[0, 0, 8, 0], [8, 0, 8, -1]],
};
function bassNote(bar, step, note, len, db = 0, sub = true) {
  if (sub) add(tSub, { bar, step, note, len, db });
  add(tBass, { bar, step, note: tr(note, 12), len, db, ms: 2 });
}
const bass = (bar, pat, g = 0) => BASS[pat].forEach(([s, iv, len, db]) => bassNote(bar, s, tr(chordOf(bar).root, iv), len, g + db));
// ---------- chords: piano stabs doubled by FM keys, rolled ----------
function stab(bar, step, len, g = 0, { fm = true, color = false } = {}) {
  const ch = chordOf(bar), notes = color ? [...ch.voicing, ch.color] : ch.voicing;
  notes.forEach((n, i) => {
    const roll = i * 5 + (i === notes.length - 1 ? 4 : 0), pan = -0.25 + (i / (notes.length - 1)) * 0.5;
    add(tPiano, { bar, step, note: n, len, db: g - (i === 0 ? 0 : 1.5) + (i === notes.length - 1 ? 1 : 0), ms: roll, pan });
    if (fm) add(tKeys, { bar, step, note: n, len, db: g, ms: roll, pan: -pan * 0.8 });
  });
}
const COMP = {
  a: [[0, 1, -1], [6, 2, 0], [11, 3, -1.5]],
  b: [[3, 1, -2], [6, 2, 0], [10, 1, -2], [14, 2, -1, true]],
  c: [[2, 2, -1.5], [7, 1, -2.5], [12, 4, 0, true]],
  d: [[0, 6, 0, true], [10, 1, -2], [14, 2, -1]],
  pad: [[0, 16, -1, true]],
  push: [[0, 2, -1], [6, 1, -1.5], [10, 1, -1.5], [12, 1, -1], [14, 1, -0.5], [15, 1, 0]],
};
const comp = (bar, pat, g = 0, o) => COMP[pat].forEach(([s, len, db, color]) => stab(bar, s, len, g + db, { color: !!color, ...o }));
// ---------- sax hook: [bar offset, step, note, len steps, dB] ----------
const HOOK_CALL = [[0, 2, "E5", 3, -1.5], [0, 6, "D5", 2, -3.5], [0, 8, "C5", 3, -2.5], [0, 12, "A4", 5, 0], [1, 2, "C5", 1, -4], [1, 4, "D5", 2, -3], [1, 6, "E5", 7, -0.5]];
const HOOK_ANSWER = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "E5", 3, -2.5], [0, 10, "D5", 2, -3.5], [0, 12, "C5", 3, -2], [1, 1, "B4", 1, -5], [1, 2, "A4", 6, 0], [1, 10, "C5", 2, -4], [1, 12, "B4", 3, -3]];
const HOOK_ANSWER2 = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "A5", 3, 0], [0, 10, "G5", 1, -4], [0, 11, "E5", 3, -2], [1, 1, "D5", 1, -5], [1, 2, "C5", 5, -1], [1, 9, "B4", 1, -5], [1, 10, "C5", 1, -4], [1, 12, "B4", 3, -2.5]];
const sax = (bar, phrase, g = 0) => phrase.forEach(([b, s, n, len, db]) => add(tSax, { bar: bar + b, step: s, note: n, len, db: g + db, att: len >= 3 ? 0.035 : 0.012, rel: len >= 3 ? 0.2 : 0.09 }));
const chops = (bar, slots) => slots.forEach(([s, n, db, secs = 0.1], i) => add(tChop, { bar, step: s, note: n, len: sec2steps(secs), db, pan: i % 2 ? 0.45 : -0.45 }));
const clav = (bar) => [[1, 12, -2], [3, 19, -3], [6, 12, -1], [9, 15, -3], [11, 12, -2], [14, 19, -3]].forEach(([s, iv, db]) => add(tClav, { bar, step: s, note: tr(chordOf(bar).root, iv + 24), len: sec2steps(0.11), db }));
const sparkle = (bar) => { const ch = chordOf(bar); add(tVib, { bar, step: 0, note: tr(ch.color, 12), len: sec2steps(1.5), db: -1 }); add(tVib, { bar, step: 8, note: tr(ch.voicing[3], 12), len: sec2steps(1.5), db: -3 }); };

// ---------- arrangement ----------
drums(1, "a"); bass(1, "a"); comp(1, "a");
drums(2, "b"); bass(2, "b"); comp(2, "b");
drums(3, "c"); bass(3, "a"); comp(3, "c");
drums(4, "fill"); bass(4, "d"); comp(4, "d");
drums(5, "a", 0.5); bass(5, "a"); comp(5, "b", -1.5);
drums(6, "b", 0.5); bass(6, "c"); comp(6, "a", -1.5);
sax(5, HOOK_CALL);
drums(7, "c", 0.5); bass(7, "b"); comp(7, "c", -1.5);
drums(8, "d", 0.5); bass(8, "d"); comp(8, "b", -1.5);
sax(7, HOOK_ANSWER);
drums(9, "hatsOnly", 1); comp(9, "pad", 4); sparkle(9); bassNote(9, 0, chordOf(9).root, 16, 0, false);
drums(10, "hatsOnly", 1); comp(10, "pad", 4); sparkle(10); bassNote(10, 0, chordOf(10).root, 16, 0, false);
drums(11, "build", -0.5); bass(11, "pedal", -1); comp(11, "pad", 2);
chops(11, [[0, "A4", 0], [3, "C5", -2], [6, "E5", 0], [10, "D5", -1], [12, "C5", -2], [14, "E5", 0, 0.14]]);
drums(12, "build", -0.5); bass(12, "pedal", -1); comp(12, "push", 0.5);
chops(12, [[0, "E5", -1], [2, "D5", -2], [4, "E5", -1], [6, "G5", -0.5], [8, "A5", 0], [9, "G5", -3], [10, "A5", 0], [11, "B4", -4], [12, "C5", -1, 0.08], [13, "D5", -1, 0.08], [14, "E5", -0.5, 0.08], [15, "G5", 0, 0.08]]);
for (let i = 0; i < 16; i++) add(tDrums, { bar: 12, step: i, note: "snareTap", db: -4 + i * 0.9, ms: 5 });
add(tFx, { bar: 11, step: 0, note: "riser", len: 32, from: 500, to: 7000 });
add(tDrums, { bar: 13, step: 0, note: "hatO", db: 2, len: sec2steps(0.35), ms: 7 });
drums(13, "a", 1); bass(13, "a", 0.5); comp(13, "a"); clav(13);
drums(14, "c", 1); bass(14, "b", 0.5); comp(14, "b"); clav(14);
drums(15, "b", 1); bass(15, "a", 0.5); comp(15, "c"); clav(15);
drums(16, "d", 1); bass(16, "d", 0.5); comp(16, "d"); clav(16);
sax(15, HOOK_ANSWER2, 0.5);

for (const t of p.tracks) t.notes.sort((a, b) => a.bar - b.bar || a.step - b.step);
const out = join(dirname(fileURLToPath(import.meta.url)), "night-bus.json");
writeFileSync(out, JSON.stringify(p, null, 1));
console.log(`wrote ${out}: ${p.tracks.reduce((s, t) => s + t.notes.length, 0)} notes on ${p.tracks.length} tracks`);
