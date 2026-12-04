#!/usr/bin/env node
// "Night Bus v3" - after the user's verdict on v2 ("too flat, no start, no beat feel, no emotion, instruments too AI"):
//   start    : bar 1 opens on the full beat with an impact (long open hat + fortissimo piano chord + sub), no filtered intro
//   beat     : longer, lower, louder 909 kick; clap stacked with a 909 snare body and a recorded clap; drier drums; 6 dB pump
//   emotion  : real multi-layer instruments through sfizz (Kawai grand 3 velocity layers, tenor sax with vibrato, violin
//              section pad, vibraphone), chords with movement (Am9 Fmaj9 Dm9-G13 Em7-E7b9), a sax melody that rises to its
//              top note, a breakdown that breathes (piano arpeggio, strings) and a build that pays off
//   not AI   : no formant "vocal" stabs, no additive organ; synthesized voices only for drums, Reese and sub
//   node projects/build-night-bus-v3.mjs && node engine/render.mjs projects/night-bus-v3.json   (sfizz must be allowed to run)
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../engine/score.mjs";

const SFZ = "~/.cache/sound-maker/sfz";
const p = newProject({ name: "Night Bus v3", bpm: 132, bars: 16, swing: 0.58, key: "A minor", loop: true });
p.notes = "UK garage 2-step @132, real instruments via sfizz. Form: 1-4 groove + piano hook | 5-8 sax melody + strings | 9-12 breakdown (piano arpeggio, strings), build | 13-16 drop + sax answer; E7b9 and riser turn into bar 1.";
p.reverb = { rt60: 1.1, wet: 0.2, bright: 5000, dark: 1600, darkTime: 0.3, predelay: 0.014 };
p.delay = { steps: 3, feedback: 0.36, db: -14, lp: 3500, hp: 300, pingpong: true, send: 0.3 };
p.glue = { threshold: -16, ratio: 2.5, attack: 0.012, release: 0.14, knee: 6 };
p.master = { lufs: -12.5, ceiling: -1, treble: 0.5, trebleHz: 9000, highpass: 28, ogg: 7 };
p.feel = { ms: 4, db: 0.8 };
p.sections = [{ name: "hook", bar: 1, bars: 4 }, { name: "sax", bar: 5, bars: 4 }, { name: "breakdown", bar: 9, bars: 4 }, { name: "drop", bar: 13, bars: 4 }];
const STEP = 60 / 132 / 4, sec2steps = (s) => +(s / STEP).toFixed(3);

p.instruments = {
  d909: { type: "drums", lag: 0, gain: 0, send: 0.08, sounds: {
    kick: { kind: "kick", tune: 1.15, decay: 0.19, tone: 0.6, db: -5, send: 0 },
    clap: { kind: "clap", tone: 0.3, decay: 0.14, db: -10, pan: 0.04, send: 0.25 },
    snare: { kind: "snare", tone: 0.45, decay: 0.13, db: -13, send: 0.2 },
    hatC: { kind: "hatC", tone: 0.35, decay: 0.05, db: -18, pan: 0.28, send: 0.05 },
    hatO: { kind: "hatO", tone: 0.3, decay: 0.26, db: -19, pan: 0.3, send: 0.1 },
    crash: { kind: "hatO", tone: 0.4, decay: 0.9, db: -14, pan: 0.1, send: 0.3 },
    rim: { kind: "rim", tune: 1, db: -19, pan: -0.22, send: 0.25 },
    maracas: { kind: "maracas", tone: 0.3, db: -23, pan: -0.38, send: 0.03 },
    shaker: { kind: "shaker", tone: 0.3, db: -24, pan: 0.38, send: 0.03 },
    tom: { kind: "tom", tune: 1.2, db: -10, pan: 0.2, send: 0.2 } } },
  real: { type: "kit", lag: 0, gain: 0, send: 0.2, sounds: {
    clap: { file: "Clap_rr1", db: -10, pan: -0.15, send: 0.3 }, clap2: { file: "Clap_rr3", db: -10, pan: -0.15, send: 0.3 },
    tap: { file: "Snare2_taps_v4_rr1_Mid", db: -20, pan: 0.18, send: 0.2 }, hat: { file: "HiHat_HitC_v2_rr1_Mid", db: -24, pan: 0.25, send: 0.05, len: 0.25, rel: 0.08 } } },
  reese: { type: "reese", lag: -2, gain: -6, send: 0, detune: 14, cutoff: 900, cutoffEnd: 320, res: 0.2, drive: 1.6, sub: -12, subOct: -1, voices: 2, att: 0.004, rel: 0.05 },
  // sfz tracks are peak-normalised to -3 dBFS by the renderer, so these gains are relative to the drums like everything else
  piano: { type: "sfz", sfz: `${SFZ}/vcsl/VCSL_Kawai_Grand.sfz`, lag: 9, gain: -4, send: 0.3 },
  sax: { type: "sfz", sfz: `${SFZ}/vcsl/VCSL_Tenor_Sax_Vib.sfz`, lag: 22, gain: -6, pan: 0.1, send: 0.38 },
  strings: { type: "sfz", sfz: `${SFZ}/vsco/VSCO_Violins_SusVib.sfz`, lag: 0, gain: -13, send: 0.5 },
  vibes: { type: "sfz", sfz: `${SFZ}/vcsl/VCSL_Vibraphone_Soft.sfz`, lag: 10, gain: -11, pan: 0.35, send: 0.5 },
  riser: { type: "riser", gain: -18, send: 0.5, from: 400, to: 8000 },
};
const T = (id, name, instrument, extra = {}) => { const t = { id, name, instrument, gain: 0, pan: 0, notes: [], ...extra }; p.tracks.push(t); return t; };
const tKick = T("kick", "909 kick", "d909", { fx: { hp: 32, drive: 1.4 } });
const tDrums = T("drums", "claps / rims / toms", "d909", { fx: { hp: 110, drive: 1.3, width: 1.15 } });
const tHats = T("hats", "hats + shakers", "d909", { fx: { hp: 2200, lp: 11000, drive: 1.2, width: 1.5, gain: 0 } });
const tReal = T("real", "recorded layers", "real", { fx: { hp: 140, drive: 1.3 } });
const tBass = T("bass", "Reese + sub", "reese", { fx: { lp: 1100, duck: { source: "kick", db: 6.5, attack: 0.004, hold: 0.03, release: 0.16 } } });
const tPiano = T("piano", "Kawai grand", "piano", { fx: { hp: 140, duck: { source: "kick", db: 3, release: 0.13 }, width: 1.25, delay: 0.12 } });
const tSax = T("sax", "tenor sax", "sax", { fx: { hp: 220, haas: 7, delay: 0.35 } });
const tStr = T("strings", "violins", "strings", { fx: { hp: 320, width: 1.6, delay: 0.15 } });
const tVib = T("vibes", "vibraphone", "vibes", { fx: { hp: 400, delay: 0.3 } });
const tFx = T("fx", "riser", "riser", { fx: { hp: 300 } });
const add = (t, n) => t.notes.push(n);

// ---------- harmony with movement ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const tr = (n, s) => { const m = midi(n) + s; return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
// per bar: [first-half chord, second-half chord] (same chord twice = one chord per bar). Bass roots are octave 2 (Reese) with its sub an octave below.
const CH = {
  Am9: { root: "A2", v: ["C4", "E4", "G4", "B4"], top: "E5", arp: ["A3", "C4", "E4", "G4", "B4", "G4", "E4", "C4"] },
  Fmaj9: { root: "F2", v: ["A3", "C4", "E4", "G4"], top: "C5", arp: ["F3", "A3", "C4", "E4", "G4", "E4", "C4", "A3"] },
  Dm9: { root: "D2", v: ["F3", "A3", "C4", "E4"], top: "A4", arp: ["D3", "F3", "A3", "C4", "E4", "C4", "A3", "F3"] },
  G13: { root: "G2", v: ["F3", "B3", "E4", "A4"], top: "B4", arp: ["G3", "B3", "D4", "F4", "A4", "F4", "D4", "B3"] },
  Em7: { root: "E2", v: ["G3", "B3", "D4", "E4"], top: "B4", arp: ["E3", "G3", "B3", "D4", "E4", "D4", "B3", "G3"] },
  E7b9: { root: "E2", v: ["G#3", "B3", "D4", "F4"], top: "B4", arp: ["E3", "G#3", "B3", "D4", "F4", "D4", "B3", "G#3"] },
};
const PROG = [["Am9", "Am9"], ["Fmaj9", "Fmaj9"], ["Dm9", "G13"], ["Em7", "E7b9"]];
const chordAt = (bar, step) => CH[PROG[(bar - 1) % 4][step < 8 ? 0 : 1]];

// ---------- drums ----------
const DRUM = {
  a: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 13], H: [2, 6, 10, 14], O: [], G: [], S: [] },
  b: { K: [0, 10], C: [4, 12], R: [3, 7, 11, 15], H: [2, 6, 10], O: [14], G: [11], S: [3, 7, 11, 15] },
  c: { K: [0, 7, 10], C: [4, 12], R: [3, 9, 13], H: [2, 10, 14], O: [6], G: [], S: [] },
  d: { K: [0, 10, 15], C: [4, 12], R: [3, 7, 9, 13, 14], H: [2, 6, 10], O: [14], G: [11, 14], S: [1, 5, 9, 13] },
  fill: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 11, 13, 15], H: [2, 6, 10, 14], O: [14], G: [9, 11, 13, 14, 15], S: [] },
  break: { K: [], C: [], R: [7, 15], H: [2, 6, 10, 14], O: [6, 14], G: [], S: [] },
  build: { K: [0, 10], C: [4, 12], R: [3, 7, 9, 13], H: [2, 6, 10, 14], O: [], G: [], S: [] },
};
function drums(bar, pat, g = 0, { maracas = true, real = true, kick = true } = {}) {
  const d = DRUM[pat];
  if (kick) for (const s of d.K) add(tKick, { bar, step: s, note: "kick", db: g + (s === 0 ? 0 : -1.2) });
  for (const s of d.C) { const acc = g + (s === 12 ? 0.5 : 0); add(tDrums, { bar, step: s, note: "clap", db: acc, ms: 2 }); add(tDrums, { bar, step: s, note: "snare", db: acc, ms: 0 }); if (real) add(tReal, { bar, step: s, note: bar % 2 ? "clap" : "clap2", db: acc, ms: 10 }); }
  for (const s of d.R) add(tDrums, { bar, step: s, note: "rim", db: g + (s % 4 === 3 ? 0 : -2.5), ms: 2 });
  for (const s of d.H) { add(tHats, { bar, step: s, note: "hatC", db: g, ms: 6 }); if (real) add(tReal, { bar, step: s, note: "hat", db: g, ms: 7 }); }
  for (const s of d.O) add(tHats, { bar, step: s, note: "hatO", db: g, ms: 6 });
  if (maracas) for (let s = 0; s < 16; s++) add(tHats, { bar, step: s, note: "maracas", db: g + (s % 4 === 3 ? 3 : s % 2 ? 0 : -2), ms: 4 });
  for (const s of d.S) add(tHats, { bar, step: s, note: "shaker", db: g, ms: 5 });
  for (const s of d.G) add(tReal, { bar, step: s, note: "tap", db: g, ms: 5 });
}
// ---------- bass: [step, interval, len, dB]; the root follows the half-bar chord ----------
const BASS = {
  a: [[0, 0, 3, 0], [3, 0, 1, -4], [6, 12, 1, -5], [10, 0, 2, -0.5], [13, 7, 1, -5], [14, 12, 2, -4]],
  b: [[0, 0, 2, 0], [2, 0, 1, -4], [6, 0, 2, -2], [10, 0, 3, -0.5], [13, 10, 1, -5], [15, 12, 1, -4]],
  c: [[0, 0, 4, 0], [7, 0, 1, -3], [10, 0, 3, -0.5], [14, 12, 1, -5], [15, 7, 1, -4]],
  d: [[0, 0, 3, 0], [6, 12, 1, -4], [7, 10, 1, -4], [10, 0, 3, -0.5], [14, -2, 2, -3]],
  walk: [[0, 0, 3, 0], [4, 0, 2, -2], [8, 0, 2, -1], [10, 4, 1, -3], [12, 7, 2, -1], [14, 11, 2, -2]], // E G# B D# -> A
  pedal: [[0, 0, 8, -1], [8, 0, 8, -2]],
};
const bass = (bar, pat, g = 0) => BASS[pat].forEach(([s, iv, len, db]) => add(tBass, { bar, step: s, note: tr(chordAt(bar, s).root, iv), len, db: g + db }));
// ---------- piano: comping stabs with shaped velocity, rolled; arpeggios in the breakdown ----------
function stab(bar, step, len, vel, { top = false, ms = 0 } = {}) {
  const ch = chordAt(bar, step), notes = top ? [...ch.v, ch.top] : ch.v;
  notes.forEach((n, i) => add(tPiano, { bar, step, note: n, len, vel: Math.round(vel - (i === 0 ? 0 : 6) + (i === notes.length - 1 ? 8 : 0)), ms: ms + i * 4, pan: -0.25 + (i / (notes.length - 1)) * 0.5 }));
}
const COMP = {
  a: [[0, 2, 112, true], [6, 1, 88], [10, 1, 96], [13, 2, 92, true]],
  b: [[2, 1, 86], [6, 1, 92], [10, 1, 90], [14, 2, 100, true]],
  c: [[0, 1, 96], [3, 1, 84], [7, 1, 88], [10, 2, 100, true], [14, 1, 86]],
  d: [[0, 4, 104, true], [8, 2, 96, true], [12, 1, 86], [14, 2, 100, true]],
  push: [[0, 2, 92], [4, 2, 96], [8, 2, 100], [10, 1, 96], [12, 1, 104], [14, 1, 108], [15, 1, 112, true]],
};
const comp = (bar, pat, dv = 0) => COMP[pat].forEach(([s, len, vel, top]) => stab(bar, s, len, vel + dv, { top: !!top }));
function arpeggio(bar, velFrom, velTo, db = 0) {
  for (let i = 0; i < 16; i += 2) { const ch = chordAt(bar, i), n = ch.arp[(i / 2) % 8]; add(tPiano, { bar, step: i, note: n, len: 2.5, vel: Math.round(velFrom + ((velTo - velFrom) * i) / 14), db, pan: -0.2 + (i / 15) * 0.4, ms: i % 4 === 2 ? 6 : 0 }); }
}
// ---------- sax melody: [bar offset, step, note, len steps, vel] - the phrase climbs to its top note and relaxes ----------
const SAX_A = [[0, 2, "E5", 3, 82], [0, 6, "G5", 2, 90], [0, 8, "A5", 6, 108], [1, 0, "G5", 2, 96], [1, 3, "E5", 2, 86], [1, 6, "D5", 2, 84], [1, 8, "C5", 6, 92]];
const SAX_B = [[0, 2, "C5", 2, 84], [0, 4, "D5", 2, 88], [0, 6, "E5", 4, 100], [0, 12, "D5", 2, 90], [0, 14, "C5", 2, 86], [1, 0, "B4", 3, 94], [1, 6, "A4", 8, 90]];
const SAX_C = [[0, 2, "A5", 3, 104], [0, 6, "G5", 1, 92], [0, 7, "E5", 3, 96], [0, 12, "G5", 2, 100], [0, 14, "A5", 2, 108], [1, 0, "B5", 6, 118], [1, 8, "A5", 2, 100], [1, 10, "G5", 2, 94], [1, 12, "E5", 4, 90]];
const SAX_D = [[0, 2, "E5", 2, 90], [0, 4, "D5", 2, 88], [0, 6, "C5", 4, 96], [0, 12, "B4", 2, 86], [0, 14, "C5", 1, 88], [0, 15, "D5", 1, 92], [1, 0, "E5", 4, 104], [1, 6, "B4", 2, 90], [1, 8, "A4", 7, 94]];
const sax = (bar, phrase, dv = 0) => phrase.forEach(([b, s, n, len, vel]) => add(tSax, { bar: bar + b, step: s, note: n, len, vel: vel + dv }));
// strings: pad notes (top voice + fifth) held per half bar, velocity = swell
const pad = (bar, vel, { len = 8, db = 0 } = {}) => { for (const s of [0, 8]) { const ch = chordAt(bar, s); add(tStr, { bar, step: s, note: ch.top, len, vel, db }); add(tStr, { bar, step: s, note: tr(ch.top, -5), len, vel: vel - 8, db }); } };
const sparkle = (bar, vel = 70, db = 0) => { const ch = chordAt(bar, 0); add(tVib, { bar, step: 0, note: tr(ch.top, 12), len: 8, vel, db }); add(tVib, { bar, step: 8, note: tr(chordAt(bar, 8).v[3], 12), len: 8, vel: vel - 10, db }); };

// ---------- arrangement ----------
// 1-4 the hook: a real start - crash, fortissimo chord, full beat and bass from beat 1
add(tDrums, { bar: 1, step: 0, note: "crash", db: 0, ms: 3 });
drums(1, "a", 0.5); bass(1, "a"); comp(1, "a");
drums(2, "b", 0.5); bass(2, "b"); comp(2, "b");
drums(3, "c", 0.5); bass(3, "a"); comp(3, "c");
drums(4, "fill", 0.5); bass(4, "walk"); comp(4, "d");
// 5-8 sax melody over the groove, strings swell in from bar 7
drums(5, "a", 1); bass(5, "a"); comp(5, "b", -8); sax(5, SAX_A);
drums(6, "b", 1); bass(6, "c"); comp(6, "a", -8);
drums(7, "c", 1); bass(7, "b"); comp(7, "c", -6); sax(7, SAX_B); pad(7, 64);
drums(8, "d", 1); bass(8, "walk"); comp(8, "b", -6); pad(8, 76);
// 9-10 breakdown: beat drops out, piano arpeggio rises, strings hold, vibes sparkle
// (the breakdown sits ~5 dB under the groove, not 10: piano, strings and vibes come up while the beat is out)
drums(9, "break", 1, { maracas: false, real: false }); arpeggio(9, 72, 92, 6); pad(9, 76, { db: 6 }); sparkle(9, 70, 5);
drums(10, "break", 1, { real: false }); arpeggio(10, 80, 104, 6); pad(10, 86, { db: 6 }); sparkle(10, 76, 5);
// 11-12 build: kick back, bass pedal, piano pushes, snare roll, toms, riser into the drop
drums(11, "build", 0, { kick: true }); bass(11, "pedal", -1); arpeggio(11, 88, 108, 3); pad(11, 92, { db: 3 }); sax(11, [[0, 8, "E5", 4, 96], [0, 12, "G5", 4, 104]]);
drums(12, "build", 0.5); bass(12, "pedal", 0); comp(12, "push"); pad(12, 100, { len: 8 });
for (let i = 0; i < 16; i++) add(tReal, { bar: 12, step: i, note: "tap", db: -4 + i * 1.0, ms: 5 });
for (const [s, tune] of [[8, 1.3], [10, 1.15], [12, 1.0], [14, 0.85]]) add(tDrums, { bar: 12, step: s, note: "tom", db: 0, tune });
add(tFx, { bar: 11, step: 0, note: "riser", len: 32 });
// 13-16 drop: everything, sax answer (higher, more intense), strings under, bar 16 walks to E7b9 with a riser into bar 1
add(tDrums, { bar: 13, step: 0, note: "crash", db: 1, ms: 3 });
drums(13, "a", 1.5); bass(13, "a", 0.5); comp(13, "a", -4); sax(13, SAX_C); pad(13, 86);
drums(14, "c", 1.5); bass(14, "b", 0.5); comp(14, "b", -4); pad(14, 82);
drums(15, "b", 1.5); bass(15, "a", 0.5); comp(15, "c", -4); sax(15, SAX_D); pad(15, 84);
drums(16, "d", 1.5); bass(16, "walk", 0.5); comp(16, "d", -2); pad(16, 92); sparkle(16, 80);
add(tFx, { bar: 16, step: 8, note: "riser", len: 8, db: -3, from: 600, to: 9000 });

for (const t of p.tracks) t.notes.sort((a, b) => a.bar - b.bar || a.step - b.step);
const out = join(dirname(fileURLToPath(import.meta.url)), "night-bus-v3.json");
writeFileSync(out, JSON.stringify(p, null, 1));
console.log(`wrote ${out}: ${p.tracks.reduce((s, t) => s + t.notes.length, 0)} notes on ${p.tracks.length} tracks`);
