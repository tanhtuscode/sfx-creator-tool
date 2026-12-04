#!/usr/bin/env node
// Shape Sorter background music: a cosy toy-box chamber groove that loops under gameplay.
//   F major, 100 BPM, light swing, 64 bars (~2:34) so the loop does not wear thin; mixed to sit under the SFX
//   (no low thump, no hi-hat wash, mids left open around 1-4 kHz for clicks and fits).
//   Same recorded palette as the approved win cue (clarinet, flute, oboe, violin/cello pizzicato, harp, glockenspiel,
//   tambourine/shaker), and F major so the G major win cue lands one step brighter.
// Variants differ on one axis, the lead and comping colour:
//   A-woodwind : clarinet lead, violin pizzicato comping
//   B-mallets  : marimba lead, soft vibraphone comping
// Form (8-bar sections, every bar picks its own bass / comping / percussion pattern):
//   1 A theme | 9 A' theme + flute counter | 17 B bridge, flute melody over harp | 25 A'' theme + glock octave
//   33 C breakdown (harp + glock echoes of the motif, beat out) | 41 D call (lead) and answer (flute)
//   49 A full | 57 A outro thinning out; bar 64 is C7 so the loop turns back into F at bar 1.
// node projects/build-shape-sorter-bgm.mjs [outDir] [--only A-woodwind|B-mallets]
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../engine/score.mjs";
import { renderProject, mixTable } from "../engine/render.mjs";
import { INS } from "./sfx/woodwind-palette.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), onlyAt = args.indexOf("--only"), ONLY = onlyAt >= 0 ? args.splice(onlyAt, 2)[1] : null;
const OUT = resolve(args[0] ?? join(ROOT, "deliverables", "music", "shape_sorter_bgm"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

const EXTRA = {
  harp: { type: "sampler", lag: -5, send: 0.32, rel: 0.6, samples: { G3: S("KSHarp_G3_mf", "G3", -1), B3: S("KSHarp_B3_mf", "B3", -6), D4: S("KSHarp_D4_mf", "D4", -16), F4: S("KSHarp_F4_mf", "F4", -7), A4: S("KSHarp_A4_mf", "A4", -14), C5: S("KSHarp_C5_mf", "C5", -5), E5: S("KSHarp_E5_mf", "E5", -5), G5: S("KSHarp_G5_mf", "G5", 6), B5: S("KSHarp_B5_mf", "B5", -14), D6: S("KSHarp_D6_mf", "D6", -6) } },
  marimba: { type: "sampler", lag: 0, send: 0.24, rel: 0.4, samples: { G3: S("Marimba_hit_Outrigger_G2_med_01", "G3", 6), B3: S("Marimba_hit_Outrigger_B2_med_01", "B3", -6), F4: S("Marimba_hit_Outrigger_F3_med_01", "F4", -7), C5: S("Marimba_hit_Outrigger_C4_med_01", "C5", 14), G5: S("Marimba_hit_Outrigger_G4_med_01", "G5", 6), B5: S("Marimba_hit_Outrigger_B4_med_01", "B5", -14) } },
  vibes: { type: "sampler", lag: 4, send: 0.34, rel: 0.7, samples: { B4: S("Vibes_soft_B3_v1_rr1_Main", "B4", 3), D5: S("Vibes_soft_D4_v1_rr1_Main", "D5", -6), F5: S("Vibes_soft_F4_v1_rr1_Main", "F5", -7), A5: S("Vibes_soft_A4_v1_rr1_Main", "A5", -14), C6: S("Vibes_soft_C5_v1_rr1_Main", "C6", -5), E6: S("Vibes_soft_E5_v1_rr1_Main", "E6", 19) } },
  kit: { type: "kit", send: 0.16, sounds: { shake: { file: "Mid_ShakerHighFaster_Up_rr1" }, shakeD: { file: "Mid_ShakerHighFaster_Down_rr1" }, tamb: { file: "Tamb1_Hit_v2_rr1_Mid" },
    tambS: { file: "Tamb1_Shake_rr1_Mid" }, tambRoll: { file: "Tamb1_Roll_v2_rr1_Mid" }, tri: { file: "triangle1_hit_mp" }, fing: { file: "Fing_Cymb" }, wood: { file: "wood_click_mp" },
    clave: { file: "Claves1_Hit_v2_rr1_Mid" }, chimes: { file: "windchimes_fastAsc1" } } },
};

// ---------- harmony: bass root and fifth (cello pizz range F2..C4), 3-note comping voicing, harp arpeggio ----------
const CH = {
  F: { r: "F2", f: "C3", v: ["A4", "C5", "F5"], arp: ["F3", "A3", "C4", "F4", "A4", "C5"] },
  FC: { r: "C3", f: "F2", v: ["A4", "C5", "F5"], arp: ["G3", "A3", "C4", "F4", "A4", "C5"] },
  F7: { r: "F2", f: "C3", v: ["A4", "D#5", "F5"], arp: ["F3", "A3", "C4", "D#4", "F4", "A4"] },
  Dm7: { r: "D3", f: "A2", v: ["A4", "C5", "F5"], arp: ["F3", "A3", "D4", "F4", "A4", "C5"] },
  Gm7: { r: "G2", f: "D3", v: ["A#4", "D5", "F5"], arp: ["G3", "A#3", "D4", "F4", "A#4", "D5"] },
  C7: { r: "C3", f: "G2", v: ["A#4", "E5", "G5"], arp: ["G3", "C4", "E4", "G4", "A#4", "E5"] },
  C7sus: { r: "C3", f: "G2", v: ["A#4", "C5", "F5"], arp: ["G3", "C4", "F4", "G4", "A#4", "C5"] },
  C6: { r: "C3", f: "G2", v: ["A4", "C5", "E5"], arp: ["G3", "C4", "E4", "G4", "A4", "C5"] },
  Am7: { r: "A2", f: "E3", v: ["A4", "C5", "E5"], arp: ["A3", "C4", "E4", "G4", "A4", "C5"] },
  Bbmaj7: { r: "A#2", f: "F3", v: ["A4", "D5", "F5"], arp: ["A#3", "D4", "F4", "A4", "A#4", "D5"] },
  Bb: { r: "A#2", f: "F3", v: ["A#4", "D5", "F5"], arp: ["A#3", "D4", "F4", "A#4", "D5", "F5"] },
  Bbm6: { r: "A#2", f: "F3", v: ["C#5", "F5", "G5"], arp: ["A#3", "C#4", "F4", "G4", "A#4", "C#5"] },
  D7: { r: "D3", f: "A2", v: ["A4", "C5", "F#5"], arp: ["F#3", "A3", "C4", "D4", "F#4", "A4"] },
};
const PROG = {
  A: ["F", "Dm7", "Gm7", "C7", "F", "Am7", ["Bbmaj7", "C7"], "C7"],
  B: ["Bbmaj7", "C6", "Am7", "Dm7", "Gm7", "Am7", "Bbmaj7", ["C7sus", "C7"]],
  C: ["Dm7", "Bbmaj7", "F", "C6", "Dm7", "Bbmaj7", "Gm7", ["C7sus", "C7"]],
  D: ["F", "F7", "Bb", "Bbm6", "FC", "D7", "Gm7", "C7"],
};
const FORM = ["A", "A", "B", "A", "C", "D", "A", "A"]; // section letter per 8 bars
const chordAt = (bar, step = 0) => { const sec = FORM[Math.floor((bar - 1) / 8)], e = PROG[sec][(bar - 1) % 8]; return CH[Array.isArray(e) ? e[step < 8 ? 0 : 1] : e]; };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = /^([A-G])(#?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] ? 1 : 0); };
const tr = (n, s) => { const m = midi(n) + s; return NAMES[m % 12] + (Math.floor(m / 12) - 1); };

// ---------- melodies: [bar offset, step, note, len (steps), dB] ----------
// Theme: a hop up and a stepwise drop, like a shape lifted and dropped into its slot; bars 3-4 answer it a step lower.
const THEME = [
  [0, 0, "C5", 2, -1], [0, 2, "F5", 2, 0], [0, 4, "E5", 1, -3], [0, 6, "C5", 2, -2], [0, 8, "D5", 2, -1], [0, 10, "C5", 2, -2], [0, 12, "A4", 3, -1],
  [1, 2, "D5", 1, -3], [1, 4, "C5", 2, -2], [1, 6, "A4", 2, -2], [1, 8, "F4", 4, -1], [1, 14, "G4", 1, -5], [1, 15, "A4", 1, -4],
  [2, 0, "A#4", 2, -1], [2, 2, "D5", 2, 0], [2, 4, "C5", 1, -3], [2, 6, "A#4", 2, -2], [2, 8, "C5", 2, -1], [2, 10, "A#4", 2, -2], [2, 12, "G4", 3, -1],
  [3, 2, "G4", 1, -4], [3, 3, "A4", 1, -3], [3, 4, "A#4", 2, -2], [3, 6, "C5", 2, -1], [3, 8, "E5", 4, 0], [3, 12, "D5", 1, -3], [3, 14, "C5", 2, -2],
  [4, 0, "C5", 2, -1], [4, 2, "F5", 2, 0], [4, 4, "E5", 1, -3], [4, 6, "C5", 2, -2], [4, 8, "D5", 2, -1], [4, 10, "C5", 2, -2], [4, 12, "F5", 3, 0.5],
  [5, 2, "E5", 2, -1], [5, 4, "D5", 1, -3], [5, 6, "C5", 2, -2], [5, 8, "A4", 2, -2], [5, 10, "C5", 2, -1], [5, 12, "E5", 3, 0],
  [6, 0, "D5", 2, -1], [6, 2, "F5", 2, 0], [6, 4, "D5", 1, -3], [6, 6, "A#4", 2, -2], [6, 8, "C5", 2, -1], [6, 10, "E5", 2, 0], [6, 12, "G5", 3, 1], [6, 15, "F5", 1, -3],
  [7, 0, "E5", 2, -0.5], [7, 2, "D5", 2, -2], [7, 4, "C5", 2, -2], [7, 6, "A#4", 2, -3], [7, 8, "G4", 2, -2], [7, 10, "A#4", 2, -3], [7, 12, "E4", 2, -4], [7, 14, "G4", 2, -3],
];
// flute answers in the theme's held notes, high and light
const COUNTER = [
  [1, 8, "A5", 2, -2], [1, 10, "G5", 2, -3], [1, 12, "F5", 2, -4],
  [3, 8, "G5", 2, -2], [3, 10, "E5", 2, -3], [3, 12, "C5", 2, -4],
  [5, 12, "A5", 2, -2], [5, 14, "G5", 2, -3],
  [7, 12, "C6", 2, -1], [7, 14, "A#5", 1, -3], [7, 15, "A5", 1, -3],
];
// bridge: a longer-breathed flute line that climbs to C6 in its third bar, then settles
const BRIDGE = [
  [0, 0, "F5", 3, -1], [0, 4, "D5", 2, -3], [0, 6, "F5", 2, -2], [0, 8, "A5", 4, 0], [0, 12, "G5", 2, -2], [0, 14, "F5", 2, -3],
  [1, 0, "E5", 3, -1], [1, 4, "C5", 2, -3], [1, 6, "E5", 2, -2], [1, 8, "G5", 6, 0], [1, 14, "A5", 2, -2],
  [2, 0, "C6", 3, 1], [2, 4, "A5", 2, -1], [2, 6, "G5", 2, -2], [2, 8, "E5", 4, -1], [2, 12, "C5", 2, -3], [2, 14, "D5", 2, -2],
  [3, 0, "F5", 4, -1], [3, 4, "E5", 2, -2], [3, 6, "D5", 2, -3], [3, 8, "A4", 6, -2], [3, 14, "C5", 2, -3],
  [4, 0, "D5", 3, -1], [4, 4, "A#4", 2, -3], [4, 6, "D5", 2, -2], [4, 8, "F5", 4, 0], [4, 12, "G5", 2, -2], [4, 14, "A5", 2, -1],
  [5, 0, "G5", 3, -1], [5, 4, "E5", 2, -2], [5, 6, "C5", 2, -3], [5, 8, "E5", 4, -1], [5, 12, "G5", 2, -2], [5, 14, "A5", 2, -1],
  [6, 0, "A#5", 3, 1], [6, 4, "A5", 2, -1], [6, 6, "F5", 2, -2], [6, 8, "D5", 4, -1], [6, 12, "F5", 2, -2], [6, 14, "A5", 2, -1],
  [7, 0, "G5", 4, 0], [7, 4, "F5", 2, -2], [7, 6, "C5", 2, -3], [7, 8, "E5", 4, -1], [7, 12, "E5", 1, -3], [7, 13, "F5", 1, -3], [7, 14, "G5", 2, -2],
];
// D section: lead calls, flute answers (odd bars call, even bars answer); bars 7-8 together
const CALL = [
  [0, 0, "A4", 1, -2], [0, 2, "C5", 1, -2], [0, 4, "F5", 2, 0], [0, 7, "E5", 1, -3], [0, 8, "F5", 4, -1],
  [2, 0, "D5", 1, -2], [2, 2, "F5", 1, -2], [2, 4, "F5", 2, 0], [2, 7, "D5", 1, -3], [2, 8, "A#4", 4, -1],
  [4, 0, "C5", 1, -2], [4, 2, "F5", 1, -1], [4, 4, "A4", 2, -2], [4, 6, "C5", 2, -2], [4, 8, "F5", 2, -1], [4, 10, "G5", 2, 0], [4, 12, "F5", 3, -1],
  [6, 0, "A#4", 2, -1], [6, 2, "D5", 2, -1], [6, 4, "F5", 2, 0], [6, 6, "D5", 1, -3], [6, 8, "C5", 2, -1], [6, 10, "A#4", 2, -2], [6, 12, "A4", 2, -2], [6, 14, "G4", 2, -3],
  [7, 0, "G4", 2, -2], [7, 2, "A#4", 2, -2], [7, 4, "C5", 2, -1], [7, 6, "E5", 2, -1], [7, 8, "G5", 4, 0.5], [7, 12, "E5", 2, -2], [7, 14, "D5", 2, -3],
];
const ANSWER = [
  [1, 4, "A5", 1, -2], [1, 6, "G5", 1, -3], [1, 8, "D#5", 2, -2], [1, 10, "C5", 2, -3], [1, 12, "A4", 3, -3],
  [3, 4, "C#6", 1, -1], [3, 6, "A#5", 1, -2], [3, 8, "G5", 2, -2], [3, 10, "F5", 2, -3], [3, 12, "C#5", 3, -3],
  [5, 2, "F#5", 1, -2], [5, 4, "A5", 1, -2], [5, 6, "C6", 2, -1], [5, 8, "A5", 2, -2], [5, 10, "F#5", 2, -3], [5, 12, "D5", 3, -3],
  [6, 0, "D6", 2, -4], [6, 4, "F5", 2, -4], [6, 8, "C6", 2, -4], [6, 12, "A5", 2, -5],
];
// the motif's head (hop up, step down), for glockenspiel echoes in the breakdown
const MOTIF = [[0, "C6", 0], [2, "F6", 1], [4, "E6", -2], [6, "C6", -1]];

function build(variant) {
  const mallets = variant === "B-mallets";
  const p = newProject({ name: `Shape Sorter BGM ${variant}`, bpm: 100, bars: 64, swing: 0.56, key: "F major", loop: true });
  p.notes = "Toy-box chamber groove for the Shape Sorter gameplay loop. Form A A' B A'' C(breakdown) D A A(outro); C7 in bar 64 turns into F at bar 1.";
  p.loopTail = 4;
  p.feel = { ms: 5, db: 0.8 };
  p.reverb = { rt60: 1.0, wet: 0.22, bright: 5200, dark: 1500, darkTime: 0.3, predelay: 0.014 };
  p.glue = { threshold: -18, ratio: 2, attack: 0.015, release: 0.18, knee: 6 };
  p.mix = { auto: true };
  p.hall = { rt60: 1.8, wet: 0.3, bright: 4500, dark: 1200, predelay: 0.02, hp: 250 };
  p.master = { lufs: -16, ceiling: -1.5, treble: -0.5, trebleHz: 7000, highpass: 45, ogg: 6 };
  p.sections = FORM.map((s, i) => ({ name: ["A", "A2", "B", "A3", "C", "D", "A4", "A5"][i], bar: i * 8 + 1, bars: 8 }));
  const pick = ["flute", "clarinet", "bassoon", "glock", "pizz", "cello"];
  p.instruments = { ...Object.fromEntries(pick.map((k) => [k, INS[k]])), ...EXTRA };

  const T = (id, instrument, role, extra = {}) => { const t = { id, name: id, instrument, role, gain: 0, pan: 0, notes: [], ...extra }; p.tracks.push(t); return t; };
  const tLead = T("lead", mallets ? "marimba" : "clarinet", "lead", { depth: 0.15, pan: -0.05, fx: { hp: 180 } });
  const tFlute = T("flute", "flute", "lead", { depth: 0.2, pan: 0.12, trim: -1, fx: { hp: 300 } });
  const tCounter = T("counter", "flute", "layer", { depth: 0.5, pan: 0.3, fx: { hp: 400 } });
  const tComp = T("comp", mallets ? "vibes" : "pizz", "chords", { depth: 0.45, pan: -0.2, fx: { hp: 300, width: 1.3 } });
  const tBass = T("bass", "cello", "bass", { depth: 0.05, fx: { hp: 55 } });
  const tBsn = T("bassoon", "bassoon", "layer", { depth: 0.4, pan: 0.15, trim: -3, fx: { hp: 90 } });
  const tHarp = T("harp", "harp", "layer", { depth: 0.6, pan: -0.25, fx: { hp: 160, width: 1.4 } });
  const tGlock = T("glock", "glock", "layer", { depth: 0.5, pan: 0.25, trim: -2, fx: { hp: 900 } });
  const tShaker = T("shaker", "kit", "hats", { depth: 0.3, pan: 0.32, fx: { hp: 2500 } });
  const tPerc = T("perc", "kit", "perc", { depth: 0.4, pan: -0.15, fx: { hp: 300 } });
  const add = (t, n) => t.notes.push(n);
  const melody = (t, bar, phrase, dv = 0, oct = 0) => phrase.forEach(([b, s, n, len, d]) => add(t, { bar: bar + b, step: s, note: tr(n, oct), len, db: d + dv }));

  // phrase arch: each 8-bar phrase swells gently to bar 7 and relaxes into the turnaround
  const ARCH = [-0.8, -0.4, 0, 0.3, 0, 0.4, 0.8, 0.2];
  const arch = (bar) => ARCH[(bar - 1) % 8];

  // ---------- bass: [step, "r" | "f" | "o" (octave) | "a" (chromatic approach to next bar), len, dB] ----------
  const BASS = {
    oom: [[0, "r", 4, 0], [8, "f", 4, -2]],
    oomp: [[0, "r", 3, 0], [6, "r", 1, -6], [8, "f", 3, -2], [14, "o", 1, -5]],
    skip: [[0, "r", 3, 0], [3, "r", 1, -6], [8, "f", 3, -2], [11, "f", 1, -6]],
    walk: [[0, "r", 3, 0], [8, "f", 3, -2], [14, "a", 2, -3]],
    hold: [[0, "r", 8, -2], [8, "f", 6, -4]],
  };
  const bass = (bar, pat, g = 0) => BASS[pat].forEach(([s, w, len, d]) => {
    const ch = chordAt(bar, s), next = chordAt(bar === 64 ? 1 : bar + 1, 0);
    const n = w === "r" ? ch.r : w === "f" ? ch.f : w === "o" ? tr(ch.r, 12) : tr(next.r, midi(next.r) > midi(ch.r) ? -1 : 1);
    add(tBass, { bar, step: s, note: n, len, db: g + d + arch(bar) });
  });
  const bassoon = (bar, g = 0) => add(tBsn, { bar, step: 0, note: tr(chordAt(bar).r, 12), len: 6, db: g + arch(bar) });

  // ---------- comping: off-beat "pah" chords, rolled a little ----------
  const COMP = { pah: [4, 12], pah8: [2, 6, 10, 14], skip: [4, 10, 12], push: [4, 12, 14], one: [4] };
  const comp = (bar, pat, g = 0) => COMP[pat].forEach((s) => chordAt(bar, s).v.forEach((n, i) =>
    add(tComp, { bar, step: s, note: n, len: mallets ? 3 : 1, db: g + arch(bar) + (s % 4 === 2 ? -2.5 : 0) + (i === 2 ? 0.5 : -1), ms: i * 6 })));

  // ---------- harp: rising 8th-note arpeggio, or a rolled chord ----------
  const harpArp = (bar, g = 0, fromStep = 0) => { for (let s = fromStep; s < 16; s += 2) { const ch = chordAt(bar, s), i = (s / 2) % 6; add(tHarp, { bar, step: s, note: ch.arp[i], len: 4, db: g + arch(bar) + (s % 8 === 0 ? 0 : -2) }); } };
  const harpRoll = (bar, step = 0, g = 0) => chordAt(bar, step).arp.forEach((n, i) => add(tHarp, { bar, step, note: n, len: 8, db: g - i * 0.4, ms: i * 22 }));

  // ---------- percussion ----------
  function shaker(bar, g = 0, pat = "8") {
    const steps = pat === "8" ? [0, 2, 4, 6, 8, 10, 12, 14] : pat === "16" ? [...Array(16).keys()] : [2, 6, 10, 14];
    for (const s of steps) add(tShaker, { bar, step: s, note: s % 4 === 0 ? "shakeD" : "shake", db: g + (s % 4 === 2 ? 0 : s % 2 ? -6 : -3), ms: 6 });
  }
  const PERC = {
    back: [[4, "tamb", -1], [12, "tamb", 0]],
    backW: [[4, "tamb", -1], [11, "wood", -6], [12, "tamb", 0]],
    clave: [[4, "tamb", -1], [3, "clave", -7], [10, "clave", -8], [12, "tamb", 0]],
    light: [[12, "tambS", -3]],
    fill: [[4, "tamb", -1], [8, "tambS", -4], [12, "tamb", 0], [14, "wood", -5], [15, "wood", -6]],
  };
  const perc = (bar, pat, g = 0) => PERC[pat].forEach(([s, n, d]) => add(tPerc, { bar, step: s, note: n, db: g + d + arch(bar), ms: 4 }));
  const accent = (bar, n, g = 0) => add(tPerc, { bar, step: 0, note: n, db: g });

  const sparkle = (bar, step, notes, g = 0) => notes.forEach((n, i) => add(tGlock, { bar, step: step + i * 2, note: n, db: g - i, len: 4 }));

  // ================= arrangement =================
  // 1-8 A: the theme, light accompaniment so the loop starts calm; tambourine joins at bar 5
  melody(tLead, 1, THEME, -1);
  harpRoll(1, 0, -5); accent(1, "tri", -8);
  ["oom", "oom", "oom", "walk", "oom", "oomp", "oom", "walk"].forEach((b, i) => bass(1 + i, b, -1));
  ["pah", "pah", "pah", "skip", "pah", "pah", "pah", "push"].forEach((c, i) => comp(1 + i, c, -1));
  for (let b = 1; b <= 8; b++) shaker(b, -3, b < 5 ? "off" : "8");
  for (let b = 5; b <= 8; b++) perc(b, b === 8 ? "fill" : "light", -1);
  sparkle(8, 10, ["E6", "G6", "C7"], -4);

  // 9-16 A': theme again, flute counter-melody, bassoon warms the "oom", full light groove
  melody(tLead, 9, THEME, 0); melody(tCounter, 9, COUNTER, 0);
  accent(9, "tri", -4);
  ["oomp", "oom", "skip", "walk", "oomp", "oom", "oomp", "walk"].forEach((b, i) => bass(9 + i, b));
  ["pah", "pah8", "pah", "skip", "pah8", "pah", "pah8", "push"].forEach((c, i) => comp(9 + i, c));
  for (let b = 9; b <= 16; b++) { shaker(b, -2); perc(b, b === 16 ? "fill" : b % 2 ? "back" : "backW"); if (b % 2) bassoon(b, -1); }
  sparkle(12, 12, ["G6", "C7"], -5); sparkle(16, 10, ["E6", "G6", "C7"], -3);

  // 17-24 B bridge: flute sings over rising harp arpeggios; the lead rests; pizz/vibes only on the backbeat
  melody(tFlute, 17, BRIDGE, 0);
  for (let b = 17; b <= 24; b++) harpArp(b, b < 21 ? -1 : 0);
  ["oom", "oom", "skip", "oom", "oom", "skip", "oom", "walk"].forEach((b, i) => bass(17 + i, b, -0.5));
  ["one", "pah", "one", "pah", "one", "pah", "pah", "push"].forEach((c, i) => comp(17 + i, c, -2));
  for (let b = 17; b <= 24; b++) { shaker(b, -3); perc(b, b === 24 ? "fill" : b % 2 ? "light" : "backW", -1); }
  accent(17, "fing", -8); sparkle(20, 8, ["A6", "F6"], -6); sparkle(24, 12, ["G6", "C7"], -4);

  // 25-32 A'': theme brighter, glockenspiel doubles two octaves up on the hop of each phrase
  melody(tLead, 25, THEME, 0.5); melody(tCounter, 25, COUNTER, -1);
  THEME.filter(([b, s]) => [0, 4].includes(b) && s <= 6).forEach(([b, s, n, , d]) => add(tGlock, { bar: 25 + b, step: s, note: tr(n, 12), len: 3, db: d - 3 }));
  accent(25, "tri", -3);
  ["oomp", "skip", "oomp", "walk", "oomp", "skip", "oomp", "walk"].forEach((b, i) => bass(25 + i, b, 0.5));
  ["pah8", "pah", "pah8", "skip", "pah8", "pah", "pah8", "push"].forEach((c, i) => comp(25 + i, c, 0.5));
  for (let b = 25; b <= 32; b++) { shaker(b, -2); perc(b, b === 32 ? "fill" : b % 2 ? "back" : "clave"); if (b % 2) bassoon(b, 0); }

  // 33-40 C breakdown: beat out, harp carries, glockenspiel echoes the motif's head, flute holds a few long notes;
  // bars 39-40 build back (shaker 16ths, tambourine roll, walking bass)
  for (let b = 33; b <= 40; b++) harpArp(b, 3);
  melody(tCounter, 33, [[0, 4, "F5", 4, -1], [0, 8, "A5", 6, 0]], 0);
  for (const b of [33, 35, 37]) MOTIF.forEach(([s, n, d]) => add(tGlock, { bar: b, step: s + 8, note: n, len: 4, db: d + 1 }));
  melody(tCounter, 33, [[1, 0, "A5", 6, -1], [3, 0, "G5", 6, -1], [5, 0, "A5", 6, 0], [6, 0, "A#5", 6, 0], [7, 0, "C6", 4, 1], [7, 8, "A#5", 4, 0]], 0);
  ["hold", "hold", "hold", "hold", "hold", "hold", "oom", "walk"].forEach((b, i) => bass(33 + i, b, 1));
  comp(36, "one", -4); comp(38, "one", -3); ["pah", "push"].forEach((c, i) => comp(39 + i, c, -1));
  shaker(37, -6, "off"); shaker(38, -5, "off"); shaker(39, -4, "8"); shaker(40, -3, "16");
  add(tPerc, { bar: 40, step: 8, note: "tambRoll", db: -4 }); add(tPerc, { bar: 40, step: 0, note: "chimes", db: -8 });

  // 41-48 D: lead calls, flute answers; the borrowed Bbm6 in bar 44 is the wistful moment, D7 lifts it again
  accent(41, "fing", -5);
  melody(tLead, 41, CALL, 0); melody(tFlute, 41, ANSWER, 0);
  ["oomp", "oomp", "skip", "oom", "oomp", "oomp", "skip", "walk"].forEach((b, i) => bass(41 + i, b));
  ["pah8", "pah", "pah8", "pah", "pah8", "pah", "pah8", "push"].forEach((c, i) => comp(41 + i, c));
  for (let b = 41; b <= 48; b++) { shaker(b, -2); perc(b, b === 48 ? "fill" : b % 2 ? "clave" : "back"); if (b % 2) bassoon(b, -0.5); }
  harpRoll(44, 0, -3); sparkle(46, 12, ["A6", "D7"], -4);

  // 49-56 A full: everything, the loudest stretch of the loop
  accent(49, "fing", -4); accent(49, "tri", -3);
  melody(tLead, 49, THEME, 1); melody(tCounter, 49, COUNTER, 0.5);
  THEME.filter(([b, s]) => [0, 2, 4, 6].includes(b) && s <= 6).forEach(([b, s, n, , d]) => add(tGlock, { bar: 49 + b, step: s, note: tr(n, 12), len: 3, db: d - 3 }));
  for (let b = 49; b <= 56; b++) harpArp(b, -4, 8);
  ["oomp", "skip", "oomp", "walk", "oomp", "skip", "oomp", "walk"].forEach((b, i) => bass(49 + i, b, 1));
  ["pah8", "pah8", "pah8", "skip", "pah8", "pah8", "pah8", "push"].forEach((c, i) => comp(49 + i, c, 1));
  for (let b = 49; b <= 56; b++) { shaker(b, -1); perc(b, b === 56 ? "fill" : b % 2 ? "back" : "clave", 0.5); bassoon(b, b % 2 ? 0 : -2); }

  // 57-64 A outro: theme softer, texture thins so the loop breathes before bar 1 starts it again
  melody(tLead, 57, THEME, -1.5); melody(tCounter, 57, COUNTER.filter(([b]) => b < 4), -2);
  ["oom", "oomp", "oom", "walk", "oom", "oom", "oom", "walk"].forEach((b, i) => bass(57 + i, b, -0.5));
  ["pah", "pah8", "pah", "skip", "pah", "pah", "pah", "push"].forEach((c, i) => comp(57 + i, c, -1));
  for (let b = 57; b <= 64; b++) { shaker(b, b < 61 ? -2 : -3, "8"); if (b < 61 || b === 64) perc(b, b === 64 ? "fill" : b % 2 ? "back" : "backW", b < 61 ? -0.5 : -1.5); else perc(b, "light", -1); }
  harpArp(64, -3, 8); sparkle(64, 12, ["G6", "C7"], -6);

  for (const t of p.tracks) t.notes.sort((a, b) => a.bar - b.bar || a.step - b.step);
  return p;
}

for (const variant of ["A-woodwind", "B-mallets"]) {
  if (ONLY && ONLY !== variant) continue;
  const p = build(variant);
  writeFileSync(join(ROOT, "projects", `shape-sorter-bgm-${variant}.json`), JSON.stringify(p, null, 1));
  const r = renderProject(p, OUT, { name: `ShapeSorter_BGM_${variant}` });
  const m = r.metrics;
  console.log(`\n${variant}: ${r.seconds}s, ${r.eventCount} events, LUFS ${m.lufs}, true peak ${m.truePeakDbfs}, LRA ${m.loudnessRange}, seam ${m.seam.ok ? "OK" : "CHECK"} ${JSON.stringify(m.seam)}`);
  console.log(`  quiet bars (>3 dB under median ${m.medianSegmentDb}): ${m.segmentsMoreThan3dbUnderMedian.join(",") || "none"}`);
  if (r.warnings.length) console.log("  warnings:\n   " + r.warnings.slice(0, 12).join("\n   "));
  console.log(mixTable(r.mix));
  console.log(`  wav: ${r.wav}\n  ogg: ${r.ogg}\n  png: ${r.png}`);
}
