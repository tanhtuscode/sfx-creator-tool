#!/usr/bin/env node
// "Night Bus v2": the UK garage loop re-done after the reference analysis - drum-machine palette (909 kick/clap/open hat,
// 808 rim/maracas) layered with recorded hits, Reese bass + sub, organ + piano stabs, vowel "vocal" stabs + sax chops,
// sidechain ducking from the kick, saturation on the drum bus, tempo-synced delay throws, filter sweeps, bus glue.
// Targets (from research/reference/drift analysis): sub ~-11, bass ~-6, lowMid ~-6, mid ~-12, high ~-17, air ~-20 dB rel,
// centroid 600-700 Hz, 2-bar energy alternation, breakdown 4-6 dB under, drop loudest.
//   node projects/build-night-bus-v2.mjs && node engine/render.mjs projects/night-bus-v2.json
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../engine/score.mjs";

const p = newProject({ name: "Night Bus v2", bpm: 132, bars: 16, swing: 0.58, key: "A minor", loop: true });
p.notes = "UK garage 2-step @132. Form: 1-4 intro (filtered, no sub) | 5-8 full + sax hook | 9-12 breakdown, chops, riser, filter sweep | 13-16 drop + answer; Em7 turnaround into bar 1.";
p.reverb = { rt60: 1.0, wet: 0.2, bright: 4500, dark: 1500, darkTime: 0.3, predelay: 0.012 };
p.delay = { steps: 3, feedback: 0.38, db: -13, lp: 3800, hp: 300, pingpong: true, send: 0.35 };
p.glue = { threshold: -17, ratio: 2.5, attack: 0.012, release: 0.14, knee: 6 };
p.master = { lufs: -12.5, ceiling: -1, treble: 0, trebleHz: 9000, bass: 0, bassHz: 70, highpass: 30, ogg: 7 };
p.feel = { ms: 4, db: 0.8 };
p.sections = [{ name: "intro", bar: 1, bars: 4 }, { name: "hook", bar: 5, bars: 4 }, { name: "breakdown", bar: 9, bars: 4 }, { name: "drop", bar: 13, bars: 4 }];
const STEP = 60 / 132 / 4, sec2steps = (s) => +(s / STEP).toFixed(3);
const samp = (file, root, cents) => ({ file, root, cents });

// ---------- instruments ----------
p.instruments = {
  d909: { type: "drums", lag: 0, gain: 0, send: 0.12, sounds: {
    kick: { kind: "kick", tune: 1.5, decay: 0.14, tone: 0.5, db: -8, send: 0 },
    clap: { kind: "clap", tone: 0.2, decay: 0.13, db: -13, pan: 0.05, send: 0.35 },
    snare: { kind: "snare", tone: 0.5, decay: 0.14, db: -12, send: 0.3 },
    hatC: { kind: "hatC", tone: 0.3, decay: 0.045, db: -25, pan: 0.28, send: 0.08 },
    hatO: { kind: "hatO", tone: 0.25, decay: 0.24, db: -26, pan: 0.3, send: 0.12 },
    rim: { kind: "rim", tune: 1, db: -24, pan: -0.22, send: 0.3 },
    maracas: { kind: "maracas", tone: 0.25, db: -29, pan: -0.38, send: 0.05 },
    shaker: { kind: "shaker", tone: 0.25, db: -30, pan: 0.38, send: 0.05 },
    tom: { kind: "tom", tune: 1.2, db: -12, pan: 0.2, send: 0.25 } } },
  real: { type: "kit", lag: 0, gain: 0, send: 0.25, sounds: {
    clap: { file: "Clap_rr1", db: -13, pan: -0.15, send: 0.4 }, clap2: { file: "Clap_rr3", db: -13, pan: -0.15, send: 0.4 },
    tap: { file: "Snare2_taps_v4_rr1_Mid", db: -22, pan: 0.18, send: 0.25 }, hat: { file: "HiHat_HitC_v2_rr1_Mid", db: -29, pan: 0.25, send: 0.08, len: 0.25, rel: 0.08 },
    shk: { file: "Mid_ShakerHighFaster_Up_rr1", db: -28, pan: -0.3, send: 0.05 }, shk2: { file: "Mid_ShakerHighFaster_Down_rr2", db: -28, pan: -0.3, send: 0.05 } } },
  // saws an octave above the written note's sub (subOct -1): the growl sits at 90-250 Hz, the sine sub below it at -10 dB
  reese: { type: "reese", lag: -2, gain: -6, send: 0, detune: 16, cutoff: 700, cutoffEnd: 260, res: 0.22, drive: 1.7, sub: -14, subOct: -1, voices: 2, att: 0.004, rel: 0.05 },
  organ: { type: "organ", lag: 8, gain: -11, send: 0.3, drawbars: [8, 6, 8, 7, 0, 3, 0, 0, 1], click: 0.3, vibrato: 0.004, rate: 6.3, att: 0.003, rel: 0.035 },
  piano: { type: "sampler", lag: 10, gain: -10, send: 0.3, rel: 0.15, samples: {
    A2: samp("GPiano_sus_A1_v3_rr1_Player", "A2", 1), C3: samp("GPiano_sus_C2_v3_rr1_Player", "C3", 9), E3: samp("GPiano_sus_E2_v3_rr1_Player", "E3", 1), "A#3": samp("GPiano_sus_A#2_v3_rr1_Player", "A#3", -1),
    C4: samp("GPiano_sus_C3_v3_rr1_Player", "C4", 4), D4: samp("GPiano_sus_D3_v3_rr1_Player", "D4", -6), E4: samp("GPiano_sus_E3_v3_rr1_Player", "E4", -5), "G#4": samp("GPiano_sus_G#3_v3_rr1_Player", "G#4", -6),
    C5: samp("GPiano_sus_C4_v3_rr1_Player", "C5", -5), D5: samp("GPiano_sus_D4_v3_rr1_Player", "D5", -6), E5: samp("GPiano_sus_E4_v3_rr1_Player", "E5", -5) } },
  vox: { type: "vowel", lag: 6, gain: -22, send: 0.4, vowel: "ah", res: 0.9, bright: 0.2, att: 0.012, rel: 0.07 },
  sax: { type: "sampler", lag: 18, gain: -11, pan: 0.1, send: 0.4, samples: {
    "A#4": samp("BrettTenor_NV_Main_A#3_vl3_rr1", "A#4", -1), C5: samp("BrettTenor_NV_Main_C4_vl3_rr1", "C5", -1), D5: samp("BrettTenor_NV_Main_D4_vl3_rr1", "D5", -6), E5: samp("BrettTenor_NV_Main_E4_vl3_rr1", "E5", -3), "A#5": samp("BrettTenor_NV_Main_A#4_vl3_rr1", "A#5", -1) } },
  saxChop: { type: "sampler", lag: 0, gain: -14, send: 0.45, att: 0.004, rel: 0.012, samples: {
    "A#4": samp("BrettTenor_NV_Main_A#3_vl3_rr1", "A#4", -1), C5: samp("BrettTenor_NV_Main_C4_vl3_rr1", "C5", -1), D5: samp("BrettTenor_NV_Main_D4_vl3_rr1", "D5", -6), E5: samp("BrettTenor_NV_Main_E4_vl3_rr1", "E5", -3), "A#5": samp("BrettTenor_NV_Main_A#4_vl3_rr1", "A#5", -1) } },
  vibes: { type: "sampler", lag: 10, gain: -22, pan: 0.4, send: 0.6, rel: 0.6, samples: { A5: samp("Vibes_soft_A4_v1_rr1_Main", "A5", -14), C6: samp("Vibes_soft_C5_v1_rr1_Main", "C6", -5), E6: samp("Vibes_soft_E5_v1_rr1_Main", "E6", 19) } },
  riser: { type: "riser", gain: -19, send: 0.5, from: 400, to: 8000 },
};
const T = (id, name, instrument, extra = {}) => { const t = { id, name, instrument, gain: 0, pan: 0, notes: [], ...extra }; p.tracks.push(t); return t; };
// tracks + FX chains
const tKick = T("kick", "909 kick", "d909", { fx: { hp: 35, drive: 1.3 } });
const tDrums = T("drums", "909/808 drums", "d909", { fx: { hp: 120, drive: 1.6, width: 1.2 } });
const tHats = T("hats", "hats + shakers", "d909", { fx: { hp: 2500, lp: 7500, drive: 1.2, width: 1.5, delay: 0.1, gain: -3 } });
const tReal = T("real", "recorded layers", "real", { fx: { hp: 150, drive: 1.3 } });
const tBass = T("bass", "Reese + sub", "reese", { fx: { lp: 1000, duck: { source: "kick", db: 7, attack: 0.004, hold: 0.025, release: 0.17 } } });
const tOrgan = T("organ", "organ stabs", "organ", { fx: { hp: 160, drive: 1.25, duck: { source: "kick", db: 3.5, release: 0.13 }, haas: 9, delay: 0.3, auto: [] } });
const tPiano = T("piano", "piano stabs", "piano", { fx: { hp: 220, duck: { source: "kick", db: 3, release: 0.13 }, width: 1.3, delay: 0.2 } });
const tVox = T("vox", "vowel stabs", "vox", { fx: { hp: 260, duck: { source: "kick", db: 2.5, release: 0.12 }, width: 1.4, delay: 0.45 } });
const tSax = T("sax", "sax hook", "sax", { fx: { hp: 300, haas: 7, delay: 0.4 } });
const tChop = T("chops", "sax chops", "saxChop", { fx: { hp: 350, width: 1.5, delay: 0.5 } });
const tVib = T("vibes", "vibes", "vibes", { fx: { hp: 400, delay: 0.3 } });
const tFx = T("fx", "riser", "riser", { fx: { hp: 300 } });
const add = (t, n) => t.notes.push(n);

// ---------- music helpers ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const tr = (n, s) => { const m = midi(n) + s; return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
const CHORDS = [
  { name: "Am9", root: "A1", voicing: ["C4", "E4", "G4", "B4"], color: "E5", vox: ["A4", "C5"] },
  { name: "Fmaj9", root: "F1", voicing: ["A3", "C4", "E4", "G4"], color: "C5", vox: ["A4", "E5"] },
  { name: "Dm9", root: "D2", voicing: ["F3", "A3", "C4", "E4"], color: "A4", vox: ["F4", "A4"] },
  { name: "Em7", root: "E1", voicing: ["B3", "D4", "E4", "G4"], color: "B4", vox: ["G4", "B4"] },
];
const chordOf = (bar) => CHORDS[(bar - 1) % 4];

// ---------- drums: K kick, C clap, R rim, H closed hat, O open hat, M maracas (every 16th), G ghost taps, S shaker ----------
const DRUM = {
  a: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 13], H: [2, 6, 10, 14], O: [], G: [], S: [] },
  b: { K: [0, 10], C: [4, 12], R: [3, 7, 11, 15], H: [2, 6, 10], O: [14], G: [11], S: [3, 7, 11, 15] },
  c: { K: [0, 7, 10], C: [4, 12], R: [3, 9, 13], H: [2, 10, 14], O: [6], G: [], S: [] },
  d: { K: [0, 10, 15], C: [4, 12], R: [3, 7, 9, 13, 14], H: [2, 6, 10], O: [14], G: [11, 14], S: [1, 5, 9, 13] },
  fill: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 11, 13, 15], H: [2, 6, 10, 14], O: [14], G: [9, 11, 13, 14, 15], S: [] },
  intro: { K: [], C: [4, 12], R: [3, 7, 9, 13], H: [2, 6, 10, 14], O: [], G: [], S: [] },
  break: { K: [], C: [], R: [7, 15], H: [2, 6, 10, 14], O: [6, 14], G: [], S: [] },
  build: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 13], H: [2, 6, 10, 14], O: [], G: [], S: [] },
};
function drums(bar, pat, g = 0, { maracas = true, real = true, kick = true } = {}) {
  const d = DRUM[pat];
  if (kick) for (const s of d.K) add(tKick, { bar, step: s, note: "kick", db: g + (s === 0 ? 0 : -1.5) });
  for (const s of d.C) { add(tDrums, { bar, step: s, note: "clap", db: g + (s === 12 ? 0.5 : 0), ms: 3 }); if (real) add(tReal, { bar, step: s, note: bar % 2 ? "clap" : "clap2", db: g, ms: 11 }); }
  for (const s of d.R) add(tDrums, { bar, step: s, note: "rim", db: g + (s % 4 === 3 ? 0 : -2.5), ms: 2 });
  for (const s of d.H) { add(tHats, { bar, step: s, note: "hatC", db: g, ms: 6 }); if (real) add(tReal, { bar, step: s, note: "hat", db: g, ms: 7 }); }
  for (const s of d.O) add(tHats, { bar, step: s, note: "hatO", db: g, ms: 6 });
  if (maracas) for (let s = 0; s < 16; s++) add(tHats, { bar, step: s, note: "maracas", db: g + (s % 4 === 3 ? 3 : s % 2 ? 0 : -2), ms: 4 });
  for (const s of d.S) add(tHats, { bar, step: s, note: "shaker", db: g, ms: 5 });
  for (const s of d.G) add(tReal, { bar, step: s, note: "tap", db: g, ms: 5 });
}
// ---------- bass: [step, interval, len steps, dB] on the Reese (its own sine sub rides underneath) ----------
const BASS = {
  a: [[0, 0, 3, 0], [3, 0, 1, -4], [6, 12, 1, -5], [10, 0, 2, -0.5], [13, 7, 1, -5], [14, 12, 2, -4]],
  b: [[0, 0, 2, 0], [2, 0, 1, -4], [6, 0, 2, -2], [10, 0, 3, -0.5], [13, 10, 1, -5], [15, 12, 1, -4]],
  c: [[0, 0, 4, 0], [7, 0, 1, -3], [10, 0, 3, -0.5], [14, 12, 1, -5], [15, 7, 1, -4]],
  d: [[0, 0, 3, 0], [6, 12, 1, -4], [7, 10, 1, -4], [10, 0, 3, -0.5], [14, -2, 2, -3]],
  pedal: [[0, 0, 8, -1], [8, 0, 8, -2]],
};
const bass = (bar, pat, g = 0) => BASS[pat].forEach(([s, iv, len, db]) => add(tBass, { bar, step: s, note: tr(chordOf(bar).root, iv + 12), len, db: g + db }));
// ---------- chords: organ stabs (rolled), optionally piano layered on top ----------
function stab(bar, step, len, g = 0, { piano = false, color = false } = {}) {
  const ch = chordOf(bar), notes = color ? [...ch.voicing, ch.color] : ch.voicing;
  notes.forEach((n, i) => {
    const roll = i * 4 + (i === notes.length - 1 ? 3 : 0), pan = -0.3 + (i / (notes.length - 1)) * 0.6;
    add(tOrgan, { bar, step, note: n, len, db: g - (i === 0 ? 0 : 1) + (i === notes.length - 1 ? 1 : 0), ms: roll, pan });
    if (piano) add(tPiano, { bar, step, note: n, len: Math.max(len, 1), db: g - 1, ms: roll + 3, pan: -pan });
  });
}
const COMP = {
  a: [[2, 1, -1], [5, 1, -1.5], [10, 1, 0], [13, 2, -1]],
  b: [[2, 1, -1], [6, 1, -0.5], [10, 1, -1], [13, 1, -1.5], [14, 2, 0, true]],
  c: [[3, 1, -1.5], [7, 1, -2], [10, 2, 0], [13, 1, -1]],
  d: [[0, 2, 0, true], [5, 1, -1.5], [10, 1, -0.5], [14, 2, -1]],
  pad: [[0, 16, -2, true]],
  push: [[0, 2, -1], [6, 1, -1], [10, 1, -1], [12, 1, -0.5], [14, 1, -0.5], [15, 1, 0]],
};
const comp = (bar, pat, g = 0, o) => COMP[pat].forEach(([s, len, db, color]) => stab(bar, s, len, g + db, { color: !!color, ...o }));
// ---------- vowel stabs: short "vocal" hits on 1, 4, 11, 14 (the pattern from the short), alternating vowels ----------
function vox(bar, g = 0, pat = 0) {
  const ch = chordOf(bar), slots = pat ? [[1, 0, "oh"], [4, 1, "ah"], [9, 0, "eh"], [11, 1, "ah"], [14, 0, "oo"]] : [[1, 0, "ah"], [4, 1, "oo"], [11, 1, "eh"], [14, 0, "ah"]];
  slots.forEach(([s, i, v], k) => add(tVox, { bar, step: s, note: ch.vox[i], len: 1.1, db: g + (s === 11 ? 1 : 0), pan: k % 2 ? 0.3 : -0.3, vowel: v }));
}
// ---------- sax hook ----------
const HOOK_CALL = [[0, 2, "E5", 3, -1.5], [0, 6, "D5", 2, -3.5], [0, 8, "C5", 3, -2.5], [0, 12, "A4", 5, 0], [1, 2, "C5", 1, -4], [1, 4, "D5", 2, -3], [1, 6, "E5", 7, -0.5]];
const HOOK_ANSWER = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "E5", 3, -2.5], [0, 10, "D5", 2, -3.5], [0, 12, "C5", 3, -2], [1, 1, "B4", 1, -5], [1, 2, "A4", 6, 0], [1, 10, "C5", 2, -4], [1, 12, "B4", 3, -3]];
const HOOK_ANSWER2 = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "A5", 3, 0], [0, 10, "G5", 1, -4], [0, 11, "E5", 3, -2], [1, 1, "D5", 1, -5], [1, 2, "C5", 5, -1], [1, 9, "B4", 1, -5], [1, 10, "C5", 1, -4], [1, 12, "B4", 3, -2.5]];
const sax = (bar, phrase, g = 0) => phrase.forEach(([b, s, n, len, db]) => add(tSax, { bar: bar + b, step: s, note: n, len, db: g + db, att: len >= 3 ? 0.035 : 0.012, rel: len >= 3 ? 0.2 : 0.09 }));
const chops = (bar, slots) => slots.forEach(([s, n, db, secs = 0.1], i) => add(tChop, { bar, step: s, note: n, len: sec2steps(secs), db, pan: i % 2 ? 0.45 : -0.45 }));
const sparkle = (bar) => { const ch = chordOf(bar); add(tVib, { bar, step: 0, note: tr(ch.color, 12), len: sec2steps(1.5), db: -1 }); add(tVib, { bar, step: 8, note: tr(ch.voicing[3], 12), len: sec2steps(1.5), db: -3 }); };

// ---------- arrangement ----------
// 1-4 intro: no kick/sub until bar 3, hats + rims + organ + vox, the organ low-pass opens over the four bars
drums(1, "intro", -1, { maracas: false, real: false, kick: false }); comp(1, "a", -2); vox(1, -3);
drums(2, "intro", -0.5, { real: false, kick: false }); comp(2, "b", -1.5); vox(2, -2, 1);
drums(3, "a", 0); bass(3, "a", -1); comp(3, "c", -1); vox(3, -1);
drums(4, "fill", 0); bass(4, "d", -0.5); comp(4, "d", -0.5); vox(4, -0.5, 1);
tOrgan.fx.auto = [{ bar: 1, step: 0, hz: 900 }, { bar: 3, step: 0, hz: 3500 }, { bar: 5, step: 0, hz: 16000 }, { bar: 9, step: 0, hz: 16000 }, { bar: 9, step: 8, hz: 1400 }, { bar: 12, step: 15, hz: 16000 }];
// 5-8 full groove + sax hook, piano doubles the organ on the color stabs
drums(5, "a", 0.5); bass(5, "a"); comp(5, "b", -1, { piano: true }); vox(5, -1.5);
drums(6, "b", 0.5); bass(6, "c"); comp(6, "a", -1, { piano: true }); vox(6, -1.5, 1);
sax(5, HOOK_CALL);
drums(7, "c", 1); bass(7, "b"); comp(7, "c", -0.5, { piano: true }); vox(7, -1);
drums(8, "d", 1); bass(8, "d"); comp(8, "b", -0.5, { piano: true }); vox(8, -1, 1);
sax(7, HOOK_ANSWER);
// 9-12 breakdown: no kick, pad chords (organ filtered down then swept up), vibes, chops, pedal bass returns in 11, riser, build
drums(9, "break", -1, { maracas: false, real: false }); comp(9, "pad", 1, { piano: true }); sparkle(9); vox(9, -4);
drums(10, "break", -1, { real: false }); comp(10, "pad", 1, { piano: true }); sparkle(10); vox(10, -3, 1);
drums(11, "build", -0.5, { kick: false }); bass(11, "pedal", -2); comp(11, "pad", 0.5);
chops(11, [[0, "A4", 0], [3, "C5", -2], [6, "E5", 0], [10, "D5", -1], [12, "C5", -2], [14, "E5", 0, 0.14]]);
drums(12, "build", 0); bass(12, "pedal", -1); comp(12, "push", 0.5);
chops(12, [[0, "E5", -1], [2, "D5", -2], [4, "E5", -1], [6, "G5", -0.5], [8, "A5", 0], [9, "G5", -3], [10, "A5", 0], [11, "B4", -4], [12, "C5", -1, 0.08], [13, "D5", -1, 0.08], [14, "E5", -0.5, 0.08], [15, "G5", 0, 0.08]]);
for (let i = 0; i < 16; i++) add(tReal, { bar: 12, step: i, note: "tap", db: -3 + i * 0.9, ms: 5 });
for (const [s, tune] of [[8, 1.3], [10, 1.15], [12, 1.0], [14, 0.85]]) add(tDrums, { bar: 12, step: s, note: "tom", db: -2, tune });
add(tFx, { bar: 11, step: 0, note: "riser", len: 32 });
// 13-16 drop: everything, hats up, piano on all stabs, sax answer variant, Em7 turnaround
add(tHats, { bar: 13, step: 0, note: "hatO", db: 3, decay: 0.5, ms: 6 });
drums(13, "a", 1.5); bass(13, "a", 0.5); comp(13, "a", 0.5, { piano: true }); vox(13, 0);
drums(14, "c", 1.5); bass(14, "b", 0.5); comp(14, "b", 0.5, { piano: true }); vox(14, 0, 1);
drums(15, "b", 1.5); bass(15, "a", 0.5); comp(15, "c", 0.5, { piano: true }); vox(15, 0);
drums(16, "d", 1.5); bass(16, "d", 0.5); comp(16, "d", 0.5, { piano: true }); vox(16, 0, 1);
sax(15, HOOK_ANSWER2, 0.5);

for (const t of p.tracks) t.notes.sort((a, b) => a.bar - b.bar || a.step - b.step);
const out = join(dirname(fileURLToPath(import.meta.url)), "night-bus-v2.json");
writeFileSync(out, JSON.stringify(p, null, 1));
console.log(`wrote ${out}: ${p.tracks.reduce((s, t) => s + t.notes.length, 0)} notes on ${p.tracks.length} tracks`);
