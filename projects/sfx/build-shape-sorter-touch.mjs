#!/usr/bin/env node
// Shape Sorter "touch" sounds, second pass after the user said the musical versions of picking a piece up and pushing it
// into its socket "don't feel good". These use real recorded plastic foley (CC0 packs in
// a local library registered as "game-sfx" in engine/libraries.local.json): Kenney Casino Audio (plastic chips), Kenney Impact Sounds, OwlishMedia "87 Clickety Clips",
// plus the pack's existing pops/swishes. Three directions per moment, each with three variations (_v2/_v3 = other takes),
// so the user can pick by ear:
//   piece_lift  A chip clack | B tick + air | C soft pop out of the slot
//   piece_drop  A chip laid on the board | B chip stacked on plastic | C toy thud + click
//   node_fit    A crisp snap over a soft thunk | B two-stage snap | C snap + faint bell
// Rules kept from the game's tests: <= 0.2 s, transient at 0 ms (the engine trims lead silence), same loudness targets as before.
// node projects/sfx/build-shape-sorter-touch.mjs [outDir]
import { mkdirSync, renameSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../../engine/score.mjs";
import { renderProject } from "../../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = resolve((process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null) ?? join(ROOT, "deliverables", "sfx", "shape_sorter_touch"));
const M = "cc0_starninjas_coins/", C = "kenney_casino-audio/Audio/", I = "kenney_impact-sounds/Audio/", K = "cc0_clickety_clips/";
const S = (file, root, cents = 0) => ({ file, root, cents });

const INS = {
  fx: { type: "kit", send: 0.06, sounds: {
    collide2: { file: C + "chips-collide-2.ogg" }, collide4: { file: C + "chips-collide-4.ogg" }, collide1: { file: C + "chips-collide-1.ogg" },
    lay1: { file: C + "chip-lay-1.ogg" }, lay2: { file: C + "chip-lay-2.ogg" }, lay3: { file: C + "chip-lay-3.ogg" },
    stack2: { file: C + "chips-stack-2.ogg" }, stack5: { file: C + "chips-stack-5.ogg" }, stack6: { file: C + "chips-stack-6.ogg" },
    soft0: { file: I + "impactSoft_medium_000.ogg" }, soft2: { file: I + "impactSoft_medium_002.ogg" }, soft3: { file: I + "impactSoft_medium_003.ogg" },
    gen1: { file: I + "impactGeneric_light_001.ogg" }, gen3: { file: I + "impactGeneric_light_003.ogg" }, gen4: { file: I + "impactGeneric_light_004.ogg" },
    wood0: { file: I + "impactWood_light_000.ogg" }, wood2: { file: I + "impactWood_light_002.ogg" }, wood4: { file: I + "impactWood_light_004.ogg" },
    k2: { file: K + "click2.wav" }, k3: { file: K + "click3.wav" }, k4: { file: K + "click4.wav" }, k28: { file: K + "click28.wav" }, k26: { file: K + "click26.wav" }, k27: { file: K + "click27.wav" },
    k37: { file: K + "click37.wav" }, k50: { file: K + "click50.wav" }, k53: { file: K + "click53.wav" }, k54: { file: K + "click54.wav" }, k63: { file: K + "click63.wav" },
    k77: { file: K + "click77.wav" }, k79: { file: K + "click79.wav" }, k82: { file: K + "click82.wav" }, k85: { file: K + "click85.wav" }, k87: { file: K + "click87.wav" }, k24: { file: K + "click24.wav" },
    pop1: { file: "SFX_Pop_Mouth_Low_1.ogg" }, pop2: { file: "SFX_Pop_Mouth_Low_2.ogg" }, pop3: { file: "SFX_Pop_Mouth_Low_3.wav" },
    swish: { file: "SFX_UI_Swipe_Airy_1.ogg" },
    wm0: { file: I + "impactWood_medium_000.ogg" }, wm2: { file: I + "impactWood_medium_002.ogg" }, wm4: { file: I + "impactWood_medium_004.ogg" },
    wl1: { file: I + "impactWood_light_001.ogg" }, wl3: { file: I + "impactWood_light_003.ogg" }, wl4: { file: I + "impactWood_light_004.ogg" },
    cajon: { file: "Cajon_hit3_mp_rr1" },
    met0: { file: I + "impactMetal_light_000.ogg" }, met2: { file: I + "impactMetal_light_002.ogg" }, met4: { file: I + "impactMetal_light_004.ogg" },
    ...Object.fromEntries([1, 2, 3, 5, 8, 10, 11, 12].map((n) => [`coin${n}`, { file: `${M}coin.${n}.ogg` }])) } },
  claves: { type: "sampler", send: 0.06, maxShift: 12, samples: { C5: S("Claves1_Hit_v2_rr1_Mid", "C5", 0) } },
  glock: { type: "sampler", send: 0.2, rel: 0.12, samples: { C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
};

function sound(name, { seconds = 0.2, target, layers }) {
  const p = newProject({ name, bpm: 120, loop: false });
  Object.assign(p, { seconds, fade: 0.04, loopTail: 0, reverb: { rt60: 0.3, wet: 0.08, bright: 6000, dark: 2500, predelay: 0.004 }, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    master: { norm: "momentary", target, ceiling: -1, highpass: 70, treble: 0, ogg: 6 } });
  const used = new Set(layers.map((l) => l[0]));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map(([ins, ns, o = {}], i) => ({ id: `${ins}${i}`, name: ins, instrument: ins, gain: 0, pan: 0, fx: o.fx ?? {}, notes: ns.map(([t, note, db = 0, x = {}]) => ({ t, note, db, ...x })) }));
  return p;
}
const v = (i) => (i ? `_v${i + 1}` : "");
const SETS = {
  // ---- pick a piece up (target -22, the old level) ----
  "lift-A-chip-clack": (i) => sound(`piece_lift${v(i)}`, { target: -22, layers: [["fx", [[0, ["collide2", "collide4", "collide1"][i], 0, { dur: 0.14, rel: 0.04 }]], { fx: { hp: 400, lp: 9000 } }], ["fx", [[0, ["k82", "k85", "k82"][i], -12]]]] }),
  "lift-B-tick-air": (i) => sound(`piece_lift${v(i)}`, { target: -22, layers: [["fx", [[0, ["k53", "k85", "k79"][i], 0]]], ["fx", [[0.005, "swish", -14, { dur: 0.15 }]], { fx: { hp: 1500 } }]] }),
  "lift-C-soft-pop": (i) => sound(`piece_lift${v(i)}`, { target: -22, layers: [["fx", [[0, ["pop1", "pop2", "pop3"][i], 0, { dur: 0.16, rel: 0.04 }]], { fx: { hp: 150 } }], ["fx", [[0, ["k82", "k85", "k87"][i], -10]]]] }),
  // barely there: a muffled felt tick under a breath of air, peak-normalised 14.5 dB lower than the others (user: "should feel like no sound")
  "lift-D-whisper": (i) => sound(`piece_lift${v(i)}`, { target: -22, layers: [["fx", [[0, ["k53", "k85", "k79"][i], 0, { dur: 0.08, rel: 0.03 }]], { fx: { hp: 250, lp: 1800 } }], ["fx", [[0, "swish", -16, { dur: 0.08, rel: 0.04 }]], { fx: { hp: 2500, lp: 7000 } }]] }),
  // ---- put a piece down on the board (target -19) ----
  "drop-A-chip-lay": (i) => sound(`piece_drop${v(i)}`, { target: -19, layers: [["fx", [[0, ["lay1", "lay2", "lay3"][i], 0, { dur: 0.18, rel: 0.04 }]], { fx: { hp: 200 } }], ["fx", [[0, ["soft0", "soft2", "soft3"][i], -6, { dur: 0.08, rel: 0.04 }]]]] }),
  "drop-B-chip-stack": (i) => sound(`piece_drop${v(i)}`, { target: -19, layers: [["fx", [[0, ["stack2", "stack5", "stack6"][i], 0, { dur: 0.16, rel: 0.04 }]], { fx: { hp: 250 } }], ["fx", [[0, ["gen1", "gen3", "gen4"][i], -5, { dur: 0.08, rel: 0.04 }]]]] }),
  "drop-C-toy-thud": (i) => sound(`piece_drop${v(i)}`, { target: -19, layers: [["fx", [[0, ["gen1", "gen3", "gen4"][i], 0, { dur: 0.08, rel: 0.04 }]]], ["fx", [[0.002, ["k28", "k26", "k27"][i], -5]]], ["fx", [[0, ["wood0", "wood2", "wood4"][i], -9, { dur: 0.06, rel: 0.035 }]]]] }),
  // the user picked drop C v3: all three variations now come from that take (gen4 + k27 + wood4), with small layer timing/level
  // differences here and a +-50 cent pitch offset applied after rendering (PITCH below), so repeats still vary
  "drop-C3-final": (i) => sound(`piece_drop${v(i)}`, { target: -19, layers: [["fx", [[0, "gen4", 0, { dur: 0.08, rel: 0.04 }]]], ["fx", [[[0.002, 0.004, 0.001][i], "k27", [-5, -6, -4][i]]]], ["fx", [[0, "wood4", [-9, -8, -10][i], { dur: 0.06, rel: 0.035 }]]]] }),
  // ---- push a piece into its socket (target -17) ----
  "fit-A-snap-thunk": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["fx", [[0, ["k4", "k3", "k63"][i], 0]]], ["fx", [[0, ["soft0", "soft2", "soft3"][i], -5, { dur: 0.08, rel: 0.04 }]]], ["fx", [[0.004, ["stack2", "stack5", "stack6"][i], -12, { dur: 0.1, rel: 0.03 }]], { fx: { hp: 500 } }]] }),
  "fit-B-two-stage": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["fx", [[0, ["k77", "k77", "k24"][i], 0, { dur: 0.19 }]]], ["fx", [[0, ["wood0", "wood2", "wood4"][i], -7, { dur: 0.06, rel: 0.035 }]]], ["fx", [[0, ["soft0", "soft2", "soft3"][i], -8, { dur: 0.08, rel: 0.04 }]]]] }),
  "fit-C-snap-bell": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["fx", [[0, ["k2", "k37", "k54"][i], 0]]], ["fx", [[0, ["soft0", "soft2", "soft3"][i], -6, { dur: 0.08, rel: 0.04 }]]], ["glock", [[0.01, ["C7", "C7", "G7"][i], -16, { dur: 0.15 }]]]] }),
  // ---- round 4: socket fit in the same wooden family as the chosen put-down (drop C v3 = light impact + click + light wood) ----
  "fit-W1-peg-seat": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["fx", [[0, "k27", -4]]], ["fx", [[0.012, ["wm0", "wm2", "wm4"][i], 0, { dur: 0.15, rel: 0.04 }]]], ["fx", [[0.012, ["soft0", "soft2", "soft3"][i], -8, { dur: 0.08, rel: 0.04 }]]]] }),
  "fit-W2-wood-knock": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["claves", [[0, ["C5", "D5", "F5"][i], -2]]], ["fx", [[0, ["wl1", "wl3", "wl4"][i], -3, { dur: 0.08, rel: 0.035 }]]], ["fx", [[0, "cajon", -10, { dur: 0.1, rel: 0.04 }]]]] }),
  "fit-W3-double-knock": (i) => sound(`node_fit${v(i)}`, { target: -17, layers: [["fx", [[0, ["wl1", "wl3", "wl4"][i], -5, { dur: 0.06, rel: 0.03 }]]], ["fx", [[0.045, ["wm0", "wm2", "wm4"][i], 0, { dur: 0.13, rel: 0.04 }]]], ["fx", [[0.045, "k27", -8]]]] }),
  // ---- round 4: one coin landing on the win-screen counter (plays 8 times, 55 ms apart), real recorded coins ----
  // each take is coins shaken in a hand: start just before its main clink (offset) and keep ~70 ms so it is one clean clink
  "coin-A-real-clink": (i) => sound(`victory_node${v(i)}`, { seconds: 0.16, target: -18, layers: [["fx", [[0, ["coin10","coin12","coin5"][i], 0, { trim: false, offset: [0.119,0.349,0.139][i], dur: 0.06, rel: 0.025 }]], { fx: { hp: 800 } }]] }),
  "coin-B-coin-on-stack": (i) => sound(`victory_node${v(i)}`, { seconds: 0.16, target: -18, layers: [["fx", [[0, ["coin11","coin3","coin2"][i], 0, { trim: false, offset: [0.249,0.297,0.127][i], dur: 0.06, rel: 0.025 }]], { fx: { hp: 800 } }], ["fx", [[0.028, ["coin1","coin8","coin1"][i], -7, { trim: false, offset: [0.127,0.123,0.177][i], dur: 0.045, rel: 0.025 }]], { fx: { hp: 1200 } }]] }),
  "coin-C-clink-rise": (i) => sound(`victory_node${v(i)}`, { seconds: 0.16, target: -18, layers: [["fx", [[0, ["coin10","coin12","coin5"][i], 0, { trim: false, offset: [0.119,0.349,0.139][i], dur: 0.06, rel: 0.025 }]], { fx: { hp: 800 } }], ["glock", [[0.006, ["C7", "D7", "F7"][i], -13, { dur: 0.1 }]]]] }),
};

const PEAK = { "lift-D-whisper": -16 };
const PITCH = { "drop-C3-final": [[0, 0], [50, -1], [-50, -0.5]] }; // [cents, dB] per variation
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
for (const [set, make] of Object.entries(SETS)) {
  if (ONLY && set !== ONLY) continue;
  const dir = join(OUT, set); mkdirSync(dir, { recursive: true });
  for (let i = 0; i < 3; i++) {
    // transients: a loudness target makes the limiter clamp the click (blunting it and leaving variants uneven), so render
    // once quietly to measure, then peak-normalise to -1.5 dBFS true peak with the limiter idle
    const p = make(i);
    p.master.target = -40;
    const quiet = renderProject(p, dir, { name: p.name, noPreview: true });
    p.master.gainDb = quiet.masterGainDb + ((PEAK[set] ?? -1.5) - quiet.metrics.truePeakDbfs);
    const r = renderProject(p, dir, { name: p.name });
    if (PITCH[set]) {
      const [cents, db] = PITCH[set][i], wav = join(dir, p.name + ".wav"), tmp = join(dir, p.name + ".tmp.wav");
      const af = `asetrate=${r.sampleRate ?? 48000}*${Math.pow(2, cents / 1200)},aresample=${r.sampleRate ?? 48000},volume=${db}dB,atrim=end=0.2`;
      for (const [out, codec] of [[tmp, ["-c:a", "pcm_s24le"]], [join(dir, p.name + ".ogg"), ["-c:a", "libvorbis", "-q:a", "6"]]])
        if (spawnSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-af", af, ...codec, out]).status !== 0) throw new Error("ffmpeg " + out);
      renameSync(tmp, wav);
    }
    console.log(`${set.padEnd(20)} ${p.name.padEnd(14)} ${r.seconds}s truePeak ${r.metrics.truePeakDbfs} lead ${r.metrics.seam.leadingSilenceMs}ms${r.warnings.length ? "  WARN " + r.warnings.join(" | ") : ""}`);
  }
}
