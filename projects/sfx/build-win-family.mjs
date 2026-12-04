#!/usr/bin/env node
// Win sound family built on W2 "oom-pah finish" (the user's pick). Same motif in every size:
//   oom-pah pickup (bass on the beat, woodwind chord off the beat) + flute D5-E5-F#5 climbing into a G major hit,
//   pizzicato bounce on D6, glockenspiel wink B6-D7.
//   win_small : grace note into the hit + wink              (~1.4 s, quick wins / combos)       loudest moment -15
//   win_main  : W2 polished (attack-compensated woodwinds)  (~2.6 s, level complete)            loudest moment -13
//   win_big   : W2 + woodwind answer climbing to a second, bigger hit with piccolo on top (~3.7 s, big win / 3 stars)  -12
// Recorded instruments only. node projects/sfx/build-win-family.mjs [outDir]
import { mkdirSync, rmSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderProject } from "../../engine/render.mjs";
import { sting, N } from "./woodwind-palette.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), OUT = resolve(process.argv[2] ?? join(ROOT, "deliverables", "sfx"));
mkdirSync(OUT, { recursive: true });
const E8 = 0.13; // eighth note of the pickup (double-time feel of the 114 BPM groove)

// the G major hit, shared by every size; scale = level offset, top = add piccolo/horn/bass drum for the big one
function gHit(t, { scale = 0, big = false } = {}) {
  const L = [
    { ins: "flute", pan: 0.15, notes: [N(t, "G5", -2 + scale), N(t + 0.004, "D6", -6 + scale)] },
    { ins: "oboe", pan: 0.25, notes: [N(t + 0.004, "B5", -7 + scale)] },
    { ins: "clarinet", pan: -0.15, notes: [N(t + 0.006, "D5", -5 + scale), N(t + 0.009, "G4", -8 + scale)] },
    { ins: "bassoon", notes: [N(t + 0.008, "G3", -3 + scale), N(t + 0.012, "B3", -8 + scale)] },
    { ins: "pizz", pan: -0.25, notes: [N(t + 0.005, "G5", -6 + scale), N(t + 0.009, "D6", -8 + scale)] },
    { ins: "cello", notes: [N(t + 0.01, "G2", -4 + scale)] },
    { ins: "piano", depth: 0.2, notes: [N(t + 0.008, "G2", -10 + scale, { dur: 1.1, rel: 0.5 })] },
    { ins: "glock", depth: 0.15, notes: [N(t + 0.004, "G6", -7 + scale, { pan: -0.2 }), N(t + 0.008, "D7", -8 + scale, { pan: 0.2 }), N(t + 0.012, "G7", -9 + scale)] },
    { ins: "perc", notes: [N(t, "crash", -15 + scale), N(t, "tambHit", -11 + scale, { pan: 0.3 }), N(t + 0.002, "tri", -13 + scale)] },
  ];
  if (big) L.push(
    { ins: "piccolo", pan: 0.2, notes: [N(t + 0.002, "G6", -4 + scale)] },
    { ins: "horn", depth: 0.3, notes: [N(t + 0.01, "G3", -10 + scale, { pan: -0.2 }), N(t + 0.014, "B3", -11 + scale, { pan: 0.2 })] },
    { ins: "perc", notes: [N(t, "bdrum", -12 + scale), N(t, "fing", -15 + scale, { pan: -0.3 })] });
  return L;
}
// the oom-pah pickup bar ending in a hit at t0 + 4 eighths
function oompahPickup(t0, { scale = 0, roll = true } = {}) {
  const L = [
    { ins: "bassoon", notes: [N(t0, "G3", -7 + scale), N(t0 + E8 * 2, "D3", -7 + scale)] },
    { ins: "cello", notes: [N(t0 + 0.004, "G2", -10 + scale), N(t0 + E8 * 2 + 0.004, "D3", -10 + scale)] },
    { ins: "clarinet", pan: -0.15, notes: [N(t0 + E8, "B4", -13 + scale), N(t0 + E8 * 3, "C5", -12 + scale)] },
    { ins: "oboe", pan: 0.2, notes: [N(t0 + E8 + 0.004, "D5", -15 + scale), N(t0 + E8 * 3 + 0.004, "F#4", -14 + scale)] },
    { ins: "flute", pan: 0.1, notes: [N(t0 + E8 * 1.5, "D5", -10 + scale), N(t0 + E8 * 2.5, "E5", -8 + scale), N(t0 + E8 * 3.5, "F#5", -6 + scale)] },
    { ins: "perc", notes: [N(t0 + E8, "shake", -19 + scale, { pan: -0.3 }), N(t0 + E8 * 3, "shake", -18 + scale, { pan: -0.3 })] },
  ];
  if (roll) L.push({ ins: "perc", notes: [N(t0 + E8 * 3.2, "tambRoll", -22 + scale, { pan: 0.3, dur: E8 * 0.8, rel: 0.02 })] });
  return L;
}
const wink = (t, scale = 0) => ({ ins: "glock", depth: 0.2, notes: [N(t, "B6", -11 + scale, { pan: -0.25 }), N(t + 0.07, "D7", -10 + scale, { pan: -0.2 })] });
const bounce = (t, n = 4, scale = 0) => ({ ins: "pizz", pan: 0.3, notes: [0, 0.17, 0.30, 0.39].slice(0, n).map((d, i) => N(t + d, "D6", -10 - i * 3 + scale)) });

// ---- small: a flute grace note into the hit, then the wink
const small = sting("win_small", { seconds: 1.4, target: -15, notes: "flute+clarinet grace F#5 -> G major hit -> glock wink", layers: [
  { ins: "flute", pan: 0.1, notes: [N(0, "F#5", -8)] },
  { ins: "clarinet", pan: -0.1, notes: [N(0.004, "F#5", -12)] },
  ...gHit(0.09, { scale: -1 }),
  wink(0.5, -1) ] });

// ---- main: W2 polished
const H = E8 * 4;
const main = sting("win_main", { seconds: 2.6, target: -13, notes: "oom-pah pickup -> G major hit -> pizz bounce -> glock wink (W2, attack-compensated)", layers: [
  ...oompahPickup(0), ...gHit(H), bounce(0.86), wink(1.4) ] });

// ---- big: W2 to the bounce, then the woodwinds answer climbing over a second oom-pah into a bigger hit
const H2 = 1.5;
const big = sting("win_big", { seconds: 3.7, target: -12, notes: "W2 hit -> short bounce -> woodwind answer B5-C6-D6 over oom-pah -> bigger G major hit with piccolo, horns, bass drum -> wink", layers: [
  ...oompahPickup(0), ...gHit(H, { scale: -2 }), bounce(0.86, 2, -1),
  // answer: second oom-pah bar, flute + clarinet climbing B5-C6-D6 into the big hit
  { ins: "bassoon", notes: [N(H2 - E8 * 4, "G3", -7), N(H2 - E8 * 2, "D3", -6)] },
  { ins: "cello", notes: [N(H2 - E8 * 4 + 0.004, "G2", -10), N(H2 - E8 * 2 + 0.004, "D3", -9)] },
  { ins: "flute", pan: 0.1, notes: [N(H2 - E8 * 3, "B5", -9), N(H2 - E8 * 2, "C6", -8), N(H2 - E8, "D6", -6)] },
  // harmony a third below on oboe (the clarinet samples stop at F5; the oboe has real notes up to A#5)
  { ins: "oboe", pan: -0.15, notes: [N(H2 - E8 * 3 + 0.004, "G5", -13), N(H2 - E8 * 2 + 0.004, "A5", -12), N(H2 - E8 + 0.004, "B5", -11)] },
  { ins: "perc", notes: [N(H2 - E8 * 3, "tambRoll", -20, { pan: 0.3, dur: E8 * 3, rel: 0.02 })] },
  ...gHit(H2, { scale: 1, big: true }),
  wink(2.1, 0) ] });

const rows = [];
for (const p of [small, main, big]) {
  const r = renderProject(p, OUT, { name: p.name });
  rows.push({ sound: p.name, seconds: p.seconds, truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
  if (r.warnings.length) console.log(p.name, r.warnings);
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
