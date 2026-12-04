#!/usr/bin/env node
// Mixer before/after on the v3 arrangement (composition unchanged except the excluded tenor sax: its melody moves to the
// Juno lead built from the Chamber of Reflection preset). Writes two projects:
//   projects/mix-demo-before.json  - the v3 mix as it was (no roles, no depth, single room reverb)
//   projects/mix-demo-after.json   - roles + auto loudness staging, front-to-back depth, EQ carving, hall, gentler master
//   node projects/build-mix-demo.mjs && node engine/render.mjs projects/mix-demo-before.json projects/out && node engine/render.mjs projects/mix-demo-after.json projects/out
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const src = JSON.parse(readFileSync(join(HERE, "night-bus-v3.json"), "utf8"));

function swapSax(p) {
  // TAL U-NO-LX "Chamber of Reflection Lead" values (Reverb Machine pack), played where the sax was
  p.instruments.lead = { type: "juno", lag: 14, gain: -6, send: 0.3, saw: 1, pulse: 1, pwm: 0.23, pwmLfo: 0.4, sub: 0.3, hpf: 0.5, cutoff: 0.6, res: 0.38, filterEnv: 0.19,
    attack: 0, decay: 0.66, sustain: 0.35, release: 0.54, lfoRate: 0.3, lfoDelay: 0.23, dcoLfo: 0.13, chorus: 1, octave: 0 };
  delete p.instruments.sax;
  const t = p.tracks.find((x) => x.id === "sax");
  Object.assign(t, { id: "lead", name: "Juno lead", instrument: "lead" });
  return p;
}

// ---- before: same mix settings as v3
const before = swapSax(structuredClone(src));
before.name = "Mix demo before";
before.mix = { auto: false };

// ---- after: a mix with layers
const after = swapSax(structuredClone(src));
after.name = "Mix demo after";
after.notes = "Same notes as before. Mix: roles + loudness staging, depth front-to-back, EQ carving, room + hall, gentler master.";
after.mix = { auto: true, anchorLufs: -20 };
after.reverb = { rt60: 0.7, wet: 0.35, bright: 5000, dark: 1600, darkTime: 0.25, predelay: 0.012, hp: 180 };     // short room: close parts
after.hall = { rt60: 2.6, wet: 0.55, bright: 2600, dark: 700, darkTime: 0.5, predelay: 0.04, hp: 320 };          // long dark hall: far parts
after.delay = { steps: 3, feedback: 0.32, db: -15, lp: 3200, hp: 400, pingpong: true, send: 0.25 };
after.glue = { threshold: -10, ratio: 2, attack: 0.02, release: 0.2, knee: 8 };                                   // light glue: ~1-2 dB
after.master = { lufs: -13, ceiling: -1, treble: 0, trebleHz: 9000, highpass: 28, ogg: 7 };
const T = (id) => after.tracks.find((x) => x.id === id);
const strip = {
  // FRONT: dry, bright, loudest - the beat and the lead
  kick: { role: "kick", depth: 0, fx: { hp: 30, eq: [{ type: "bell", f: 320, g: -3, q: 1.2 }, { type: "bell", f: 3500, g: 2, q: 1 }], drive: 1.3 } },
  bass: { role: "bass", depth: 0, fx: { hp: 35, eq: [{ type: "bell", f: 250, g: -2, q: 1 }], lp: 1100, width: 0, duck: { source: "kick", db: 6, attack: 0.004, hold: 0.025, release: 0.16 } } },
  // the clap's 1-1.3 kHz body is where the lead's melody sits: a 3 dB dip there leaves the crack (3-5 kHz) and lets the lead through
  drums: { role: "snare", depth: 0.15, fx: { hp: 140, eq: [{ type: "bell", f: 450, g: -2.5, q: 1.2 }, { type: "bell", f: 1150, g: -3, q: 1.3 }, { type: "highshelf", f: 8000, g: 1.5 }], comp: { threshold: -10, ratio: 3, attack: 0.004, release: 0.08, makeup: 3, mix: 0.5 }, drive: 1.2, width: 1.1 } },
  lead: { role: "lead", depth: 0, fx: { hp: 260, eq: [{ type: "bell", f: 600, g: -2, q: 1 }, { type: "bell", f: 2600, g: 2.5, q: 1 }], comp: { threshold: -8, ratio: 2.5, attack: 0.01, release: 0.12, makeup: 2 }, haas: 6, delay: 0.3 } },
  // MIDDLE: the harmony, a little back and carved so it does not fight the lead
  piano: { role: "keys", depth: 0.35, fx: { hp: 180, eq: [{ type: "bell", f: 350, g: -3.5, q: 1 }, { type: "bell", f: 2600, g: -3, q: 1.2 }], comp: { threshold: -12, ratio: 2, attack: 0.015, release: 0.15, makeup: 1 }, width: 1.3, duck: { source: "kick", db: 2.5, release: 0.12 }, delay: 0.12 } },
  hats: { role: "hats", depth: 0.2, fx: { hp: 3000, eq: [{ type: "highshelf", f: 10000, g: -2 }], drive: 1.15, width: 1.6 } },
  real: { role: "layer", depth: 0.3, fx: { hp: 200, eq: [{ type: "bell", f: 1000, g: -2, q: 1 }], width: 1.3 } },
  // BACK: dark, wet, quiet - ambience that fills the space behind
  strings: { role: "pad", depth: 0.8, fx: { hp: 400, eq: [{ type: "bell", f: 2600, g: -4, q: 1 }], width: 1.8, hall: 0.2 } },
  vibes: { role: "texture", depth: 0.65, fx: { hp: 450, width: 1.6, hall: 0.15, delay: 0.25 } },
  fx: { role: "fx", depth: 0.5, fx: { hp: 350 } },
};
for (const [id, s] of Object.entries(strip)) { const t = T(id); if (!t) continue; t.role = s.role; t.depth = s.depth; t.trim = 0; t.fx = { ...s.fx, auto: t.fx?.auto }; if (!t.fx.auto) delete t.fx.auto; }

writeFileSync(join(HERE, "mix-demo-before.json"), JSON.stringify(before, null, 1));
writeFileSync(join(HERE, "mix-demo-after.json"), JSON.stringify(after, null, 1));
console.log("wrote projects/mix-demo-before.json and projects/mix-demo-after.json");
