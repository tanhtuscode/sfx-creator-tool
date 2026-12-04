#!/usr/bin/env node
// Shape Sorter gameplay SFX, rebuilt from recorded toy-box instruments to match the background loop
// (projects/build-shape-sorter-bgm.mjs) and the win cue: wood (claves, slit drum, cajon, bongo, guiro, ratchet),
// mallets (marimba, xylophone, glockenspiel), harp, pizzicato, bassoon/horn, light percussion. Designed voices
// (bubble, thump) only as seasoning under them.
//   - every pitched sound sits in F major (mostly F pentatonic) so it agrees with the music
//   - the transient is at 0 ms and lengths stay close to the old clips, so they keep lining up with the animations
//   - file names are the AudioCatalog file names (node_fit, node_fit_v2 ...); _v2/_v3 are real variations
//     (other pitch, other take), because AudioService rotates them on repeats
// node projects/sfx/build-shape-sorter-sfx.mjs [outDir] [--only name,name]
import { mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../../engine/score.mjs";
import { renderProject } from "../../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2), oi = args.indexOf("--only"), ONLY = oi >= 0 ? new Set(args.splice(oi, 2)[1].split(",")) : null;
const OUT = resolve(args[0] ?? join(ROOT, "deliverables", "sfx", "shape_sorter_gameplay"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

// roots are measured real pitches (marimba/xylo/glock names sit an octave low; harp names are real)
const INS = {
  marimba: { type: "sampler", send: 0.18, rel: 0.3, samples: { G3: S("Marimba_hit_Outrigger_G2_loud_01", "G3", 0), B3: S("Marimba_hit_Outrigger_B2_loud_01", "B3", 3), F4: S("Marimba_hit_Outrigger_F3_loud_01", "F4", 6), C5: S("Marimba_hit_Outrigger_C4_loud_01", "C5", 14), G5: S("Marimba_hit_Outrigger_G4_loud_01", "G5", 6), B5: S("Marimba_hit_Outrigger_B4_loud_01", "B5", -14), F6: S("Marimba_hit_Outrigger_F5_loud_01", "F6", 18) } },
  marimbaSoft: { type: "sampler", send: 0.18, rel: 0.3, samples: { G3: S("Marimba_hit_Outrigger_G2_med_01", "G3", 6), F4: S("Marimba_hit_Outrigger_F3_med_01", "F4", -7), C5: S("Marimba_hit_Outrigger_C4_med_01", "C5", 14), G5: S("Marimba_hit_Outrigger_G4_med_01", "G5", 6), B5: S("Marimba_hit_Outrigger_B4_med_01", "B5", -14), F6: S("Marimba_hit_Outrigger_F5_med_01", "F6", 18) } },
  xylo: { type: "sampler", send: 0.15, rel: 0.25, samples: { C6: S("Xylo_Medium_C5_ff_01_far", "C6", -5), G6: S("Xylo_Medium_G5_ff_01_far", "G6", 17), C7: S("Xylo_Medium_C6_ff_01_far", "C7", -5), G7: S("Xylo_Medium_G6_ff_01_far", "G7", 20) } },
  glock: { type: "sampler", send: 0.24, rel: 0.5, samples: { G5: S("glock_medium_G4", "G5", 9), C6: S("glock_medium_C5", "C6", 12), G6: S("glock_medium_G5", "G6", 12), C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
  harp: { type: "sampler", send: 0.3, rel: 0.5, samples: { G3: S("KSHarp_G3_mf", "G3", -1), B3: S("KSHarp_B3_mf", "B3", -6), D4: S("KSHarp_D4_mf", "D4", -16), F4: S("KSHarp_F4_mf", "F4", -7), A4: S("KSHarp_A4_mf", "A4", -14), C5: S("KSHarp_C5_mf", "C5", -5), E5: S("KSHarp_E5_mf", "E5", -5), G5: S("KSHarp_G5_mf", "G5", 6), B5: S("KSHarp_B5_mf", "B5", -14), D6: S("KSHarp_D6_mf", "D6", -6) } },
  pizz: { type: "sampler", send: 0.22, rel: 0.2, samples: { A4: S("VlnEns_Pizz_A3_v2_rr1", "A4", 1), C5: S("VlnEns_Pizz_C4_v2_rr1", "C5", -5), E5: S("VlnEns_Pizz_E4_v2_rr1", "E5", -5), G5: S("VlnEns_Pizz_G4_v2_rr1", "G5", 6), D6: S("VlnEns_Pizz_D5_v2_rr1", "D6", -6) } },
  cello: { type: "sampler", send: 0.2, rel: 0.2, samples: { G2: S("pizzT_G1_v2_RR1", "G2", -8), D3: S("pizzT_D2_v2_RR1", "D3", -27), F3: S("pizzT_F2_v2_RR1", "F3", 11), A3: S("pizzT_A2_v2_RR1", "A3", 16), C4: S("pizzT_C3_v2_RR1", "C4", 2) } },
  bassoon: { type: "sampler", send: 0.2, rel: 0.15, samples: { C3: S("PSBassoon_C2_v2_rr1", "C3", 0), "D#3": S("PSBassoon_D#2_v2_rr1", "D#3", 3), E3: S("PSBassoon_E2_v2_rr1", "E3", -5), G3: S("PSBassoon_G2_v2_rr1", "G3", -1), A3: S("PSBassoon_A2_v2_rr1", "A3", 1), C4: S("PSBassoon_C3_v2_rr1", "C4", -5) } },
  horn: { type: "sampler", send: 0.28, rel: 0.2, samples: { "A#2": S("MOHorn_stac_A#1_v3_rr1", "A#2", -1), A3: S("MOHorn_stac_A2_v3_rr1", "A3", -6), C4: S("MOHorn_stac_C3_v3_rr1", "C4", 4) } },
  timp: { type: "sampler", send: 0.25, rel: 0.3, samples: { D3: S("Timpani3_Hit_v4_rr1_Sum", "D3", -34) } },
  timpRoll: { type: "sampler", send: 0.25, rel: 0.25, samples: { D3: S("Timpani3_Roll_v3_rr1_Sum", "D3", -34) } },
  slit: { type: "sampler", send: 0.12, rel: 0.15, maxShift: 4, samples: { "F#2": S("slitdrum1_mp_1", "F#2", -7), D4: S("slitdrum3_mp_1", "D4", 5) } },
  slit2: { type: "sampler", send: 0.12, rel: 0.15, maxShift: 4, samples: { "F#2": S("slitdrum1_mp_2", "F#2", -7), D4: S("slitdrum3_mp_2", "D4", 5) } },
  slit3: { type: "sampler", send: 0.12, rel: 0.15, maxShift: 4, samples: { "F#2": S("slitdrum1_mp_3", "F#2", -7) } },
  claves: { type: "sampler", send: 0.08, maxShift: 12, samples: { C5: S("Claves1_Hit_v2_rr1_Mid", "C5", 0) } }, // pseudo-root: pitches clicks
  kit: { type: "kit", send: 0.12, sounds: {
    wood: { file: "wood_click_mp" }, clavesMp: { file: "claves_mp" }, clavesPp: { file: "claves_pp1" }, bongo: { file: "BongoH_Hit1_v2_rr1_Mid" }, bongoL: { file: "BongoL_Hit1_v2_rr1_Mid" },
    cajon: { file: "Cajon_hit3_mp_rr1" }, cajonF: { file: "Cajon_hit1_f_rr1" }, ratchet: { file: "ratchet1" }, ratchet2: { file: "ratchet2" }, guiro: { file: "guiro_short" }, guiro2: { file: "guiro_short2" }, guiro3: { file: "guiro_short3" },
    maraca: { file: "maraca1" }, maracaShake: { file: "maraca_shake" }, cabasa: { file: "cabasa_1" }, shake: { file: "Mid_ShakerHighFaster_Up_rr1" }, shakeD: { file: "Mid_ShakerHighFaster_Down_rr1" },
    sleigh: { file: "Sleighbells_Hit_rr1_Mid" }, tamb: { file: "Tamb1_Hit_v2_rr1_Mid" }, tri: { file: "triangle1_hit_mp" }, fing: { file: "Fing_Cymb" }, chimes: { file: "windchimes_fastAsc1" },
    crash: { file: "crash_hit_ff_verytight" }, bdrum: { file: "bdrum_fff_1" }, bdrumM: { file: "bdrum_muted_fff_1" }, snare: { file: "Snare2_HitNS_v4_rr1_Mid" } } },
  bubble: { type: "bubble", send: 0.25, glide: 0.04, decay: 0.06 },
  thumpHit: { type: "kick", hz: 110, decay: 0.06, drop: 1.6, drive: 1.5, send: 0 },
  thumpSoft: { type: "kick", hz: 85, decay: 0.09, drop: 1.8, drive: 1.3, send: 0 },
  thumpBoom: { type: "kick", hz: 50, decay: 0.34, drop: 2.6, drive: 2, send: 0 },
};

// one sound = layers of [ins, notes, { gain, pan, fx }]; notes are [t, note, db, extra]; target = loudest-moment LUFS
function sound(name, { seconds, target, loop = false, reverb = { rt60: 0.5, wet: 0.16, bright: 6000, dark: 2000, predelay: 0.006 }, layers, notes = "" }) {
  const p = newProject({ name, bpm: 120, loop });
  Object.assign(p, { seconds, fade: loop ? 0 : Math.min(0.1, seconds * 0.25), loopTail: loop ? 0.6 : 0, notes, reverb, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    master: { norm: "momentary", target, ceiling: -1, highpass: 60, treble: 0, ogg: 6 } });
  const used = new Set(layers.map((l) => l[0]));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map(([ins, ns, o = {}], i) => ({ id: `${ins}${i}`, name: ins, instrument: ins, gain: o.gain ?? 0, pan: o.pan ?? 0, fx: o.fx ?? {},
    notes: ns.map(([t, note, db = 0, x = {}]) => ({ t, note, db, ...x })) }));
  return p;
}
const SOUNDS = [];
const add = (name, def) => SOUNDS.push([name, def]);
const v = (i) => (i ? `_v${i + 1}` : "");

// ================= core loop (heard hundreds of times: short, soft, satisfying) =================
// ui_click: pitched claves + wood click; three pitches
[["C6", 0.04], ["A#5", -0.04], ["A5", 0.08]].forEach(([n, pan], i) => add(`ui_click${v(i)}`, sound(`ui_click${v(i)}`, { seconds: 0.14, target: -21, notes: "claves + wood click",
  layers: [["claves", [[0, n, -2]], { pan }], ["kit", [[0.002, "wood", -10]]]] })));
// piece_lift: a light bongo tap with a small rising bubble, like plucking a toy out of a slot
[["F5", "bongo"], ["G5", "bongo"], ["A5", "bongo"]].forEach(([n, k], i) => add(`piece_lift${v(i)}`, sound(`piece_lift${v(i)}`, { seconds: 0.16, target: -22, notes: "bongo tap + rising bubble",
  layers: [["kit", [[0, k, -3 - i * 0.5]]], ["bubble", [[0.004, n, -9]]], ["kit", [[0, "clavesPp", -16]]]] })));
// piece_drop: hollow wooden thunk (slit drum takes) with a cajon body and a soft click on top
[["slit", "G2"], ["slit2", "F2"], ["slit3", "A2"]].forEach(([ins, n], i) => add(`piece_drop${v(i)}`, sound(`piece_drop${v(i)}`, { seconds: 0.2, target: -19, notes: "slit drum + cajon + wood click",
  layers: [[ins, [[0, n, 0]]], ["kit", [[0.003, "cajon", -7], [0, "wood", -15]]], ["thumpSoft", [[0, "x", -12]]]] })));
// node_fit: the satisfying "click into its slot": claves click, marimba note from F pentatonic, glock octave shine
[["C6", "C7"], ["D6", "D7"], ["F6", "F7"]].forEach(([n, g], i) => add(`node_fit${v(i)}`, sound(`node_fit${v(i)}`, { seconds: 0.2, target: -17, notes: "claves click + marimba note + glock octave + small thump",
  layers: [["claves", [[0, "G5", -5]]], ["marimba", [[0.006, n, 0]]], ["glock", [[0.008, g, -13]]], ["thumpHit", [[0, "x", -12]]]] })));
// frame_clear: a little reward pop, a two-note marimba chord and a quick glock arpeggio; three chords (F, Gm, Dm colour)
[[["C6", "F6"], ["A6", "C7", "F7"]], [["D6", "G6"], ["A#6", "D7", "G7"]], [["A5", "D6"], ["F6", "A6", "D7"]]].forEach(([mar, gl], i) => add(`frame_clear${v(i)}`, sound(`frame_clear${v(i)}`, { seconds: 0.6, target: -15, notes: "marimba dyad + glock arpeggio + tambourine",
  layers: [["marimba", mar.map((n, k) => [k * 0.008, n, -1])], ["glock", gl.map((n, k) => [0.03 + k * 0.035, n, -7 + k])], ["kit", [[0, "tamb", -12], [0.1, "tri", -18]]], ["thumpHit", [[0, "x", -11]]]] })));
// suction_hint: barely there air: a soft maraca shake and a low bubble
add("suction_hint", sound("suction_hint", { seconds: 0.14, target: -27, notes: "soft maraca + low bubble", layers: [["kit", [[0, "maraca", -4]]], ["bubble", [[0.01, "C5", -10]]]] }));
// node_launch: the node flies into the board: a shaker swish with a bubble rising
add("node_launch", sound("node_launch", { seconds: 0.2, target: -21, notes: "shaker swish + rising bubble", layers: [["kit", [[0, "shake", -2]]], ["bubble", [[0.02, "A5", -8, { glide: 0.08 }]]]] }));

// ================= mechanics =================
// ice_crack: "tik-crk": high pitched claves, a dissonant xylophone pair, and a maraca crackle
[["C6", ["G6", "A#6"]], ["A#5", ["A6", "C7"]], ["A5", ["F6", "G#6"]]].forEach(([c, xy], i) => add(`ice_crack${v(i)}`, sound(`ice_crack${v(i)}`, { seconds: 0.32, target: -17, notes: "claves + xylo cluster + maraca crackle",
  layers: [["claves", [[0, c, -2]]], ["xylo", xy.map((n, k) => [0.008 + k * 0.006, n, -6])], ["kit", [[0.012, "maraca", -9], [0.02, "cabasa", -14]]], ["thumpHit", [[0, "x", -15]]]] })));
// ice_break: the shell shatters: falling xylophone/glock shards, sleigh bells, a tight crash and a thump
add("ice_break", sound("ice_break", { seconds: 0.7, target: -15, notes: "falling xylo + glock shards, sleigh bells, tight crash, thump",
  layers: [["xylo", [["C7", 0], ["G6", 0.03], ["E6", 0.06], ["C6", 0.09], ["G6", 0.14]].map(([n, t], k) => [t, n, -2 - k])], ["glock", [[0.01, "G7", -10], [0.05, "D7", -12]]],
    ["kit", [[0, "sleigh", -6], [0, "crash", -14], [0.02, "cabasa", -12]]], ["thumpHit", [[0, "x", -6]]]] }));
// key_fly: a quick sparkle swish ending on a glock note where the key lands
add("key_fly", sound("key_fly", { seconds: 0.36, target: -19, notes: "fast wind-chime run + shaker + glock landing", layers: [["kit", [[0, "chimes", -5, { dur: 0.32 }], [0, "shake", -8]]], ["glock", [[0.27, "C7", -6]]]] }));
// key_turn: "click-clack": a short ratchet scrape, two claves clicks (second higher) and a marimba note
[["C6", "ratchet"], ["D6", "ratchet2"], ["F6", "ratchet"]].forEach(([n, r], i) => add(`key_turn${v(i)}`, sound(`key_turn${v(i)}`, { seconds: 0.34, target: -17, notes: "ratchet + two claves clicks + marimba note",
  layers: [["kit", [[0, r, -6, { dur: 0.12 }]]], ["claves", [[0, "G5", -4], [0.12, "C6", -2]]], ["marimba", [[0.12, n, -2]]]] })));
// chain_break: metal links snap: sleigh bells and tambourine burst, tight crash, a thump, then a little falling glock rattle
add("chain_break", sound("chain_break", { seconds: 0.85, target: -15, notes: "sleigh bells + tambourine + crash + thump, falling glock rattle",
  layers: [["kit", [[0, "sleigh", -2], [0.005, "tamb", -5], [0, "crash", -10], [0.18, "tamb", -14]]], ["glock", [["G7", 0.05], ["D7", 0.1], ["A6", 0.16], ["F6", 0.23]].map(([n, t], k) => [t, n, -10 - k * 1.5])], ["thumpHit", [[0, "x", -6]]]] }));
// zone_tick: lock-zone countdown tick: a short slit-drum knock with a claves edge
add("zone_tick", sound("zone_tick", { seconds: 0.2, target: -21, notes: "slit drum knock + claves", layers: [["slit", [[0, "D4", 0]]], ["claves", [[0, "C6", -12]]]] }));
// zone_open: the zone unlocks: a rising marimba F-A-C-F, chimes and a triangle
add("zone_open", sound("zone_open", { seconds: 0.62, target: -16, notes: "rising marimba arpeggio + chimes + triangle",
  layers: [["marimba", [["F5", 0], ["A5", 0.045], ["C6", 0.09], ["F6", 0.135]].map(([n, t], k) => [t, n, -3 + k])], ["kit", [[0.02, "chimes", -12, { dur: 0.5 }], [0.135, "tri", -14]]], ["claves", [[0, "C6", -12]]]] }));
// grinder_motor: a 1 s seamless loop: guiro scrapes eight to the second over slit-drum "chug" pulses
add("grinder_motor", sound("grinder_motor", { seconds: 1, target: -24, loop: true, notes: "seamless loop: guiro scrapes at 8 Hz + slit drum chugs",
  layers: [["kit", [...Array(8).keys()].map((k) => [k * 0.125, ["guiro", "guiro2", "guiro3"][k % 3], k % 2 ? -6 : -3, { dur: 0.11 }])], ["slit", [0, 0.25, 0.5, 0.75].map((t, k) => [t, k % 2 ? "F2" : "G2", k % 2 ? -8 : -5])]] }));
// grinder_break: the grinder chews a piece: a ratchet burst, wooden cracks and a low marimba drop
add("grinder_break", sound("grinder_break", { seconds: 0.72, target: -15, notes: "ratchet burst + cajon + wood cracks + falling low marimba",
  layers: [["kit", [[0, "ratchet2", -4, { dur: 0.3 }], [0, "cajonF", -3], [0.06, "wood", -8], [0.1, "clavesMp", -10], [0.15, "wood", -12]]], ["marimba", [[0.12, "C5", -6], [0.22, "G3", -4]]], ["thumpHit", [[0, "x", -5]]]] }));
// bomb_break: a toy-sized boom (plays on a lost round): bass drum, low thump, timpani, tight crash and wood debris
add("bomb_break", sound("bomb_break", { seconds: 0.95, target: -13, notes: "bass drum + boom thump + timpani + tight crash + debris",
  layers: [["kit", [[0, "bdrum", -2], [0, "crash", -7], [0.04, "cabasa", -14], [0.12, "wood", -16], [0.2, "clavesPp", -18]]], ["thumpBoom", [[0, "x", 0]]], ["timp", [[0, "D3", -6]]]] }));
// layer_reveal: a soft harp lift and glock glint
add("layer_reveal", sound("layer_reveal", { seconds: 0.36, target: -19, notes: "harp C-F-A + glock", layers: [["harp", [["C5", 0], ["F5", 0.03], ["A5", 0.06]].map(([n, t]) => [t, n, -2])], ["glock", [[0.06, "F7", -12]]]] }));
// timer_tick / timer_tock: a clock in the last seconds: high claves tick, lower slit-drum tock
add("timer_tick", sound("timer_tick", { seconds: 0.17, target: -18, notes: "high claves tick + wood", layers: [["claves", [[0, "A5", 0]]], ["kit", [[0, "wood", -12]]]] }));
add("timer_tock", sound("timer_tock", { seconds: 0.17, target: -18, notes: "slit drum tock + low claves", layers: [["slit2", [[0, "D4", 0]]], ["claves", [[0, "E5", -9]]]] }));

// ================= boosters =================
add("booster_ice", sound("booster_ice", { seconds: 0.95, target: -15, notes: "frosty sparkle: rising glock, high xylo shards, wind chimes, sleigh bells",
  layers: [["glock", [["C7", 0], ["E7", 0.04], ["G7", 0.08], ["C8", 0.12]].map(([n, t], k) => [t, n, -4 + k * 0.5])], ["xylo", [[0.14, "G7", -8], [0.2, "C7", -10]]], ["kit", [[0, "chimes", -4], [0.12, "sleigh", -10], [0.12, "tri", -12]]], ["thumpHit", [[0.12, "x", -12]]]] }));
add("booster_magnet", sound("booster_magnet", { seconds: 0.8, target: -15, notes: "accelerating marimba pull that snaps onto a pop: F F C F + bubble + tambourine",
  layers: [["marimba", [["F4", 0, -6], ["F4", 0.13, -5], ["C5", 0.23, -3], ["F5", 0.3, 0]].map(([n, t, d]) => [t, n, d])], ["bubble", [[0.3, "F6", -8, { glide: 0.06 }]]], ["kit", [[0.3, "tamb", -6], [0.3, "clavesMp", -10]]], ["pizz", [[0.3, "A4", -8], [0.3, "C5", -9]]], ["thumpHit", [[0.3, "x", -8]]]] }));
add("booster_teleport", sound("booster_teleport", { seconds: 0.7, target: -16, notes: "harp glissando up F4..C6, shaker swish, glock landing + chimes",
  layers: [["harp", ["F4", "G4", "A4", "C5", "D5", "F5", "G5", "A5", "C6"].map((n, k) => [k * 0.018, n, -6 + k * 0.4])], ["kit", [[0, "shakeD", -9], [0.16, "chimes", -12, { dur: 0.5 }]]], ["glock", [[0.16, "F7", -5]]], ["bubble", [[0.16, "C6", -10]]]] }));

// ================= results / popups =================
// victory_node: one coin landing on the counter (plays 8 times, 55 ms apart, rotating v1..v3 = rising C-D-F)
[["C7", "G7"], ["D7", "A7"], ["F7", "C8"]].forEach(([n, o], i) => add(`victory_node${v(i)}`, sound(`victory_node${v(i)}`, { seconds: 0.16, target: -18, notes: "glock coin + octave-fifth glint + claves",
  layers: [["glock", [[0, n, 0], [0.012, o, -12]]], ["claves", [[0, "C6", -14]]]] })));
add("victory_tap", sound("victory_tap", { seconds: 0.18, target: -19, notes: "marimba + claves tap", layers: [["marimba", [[0.004, "C6", 0]]], ["claves", [[0, "G5", -8]]]] }));
add("victory_intro", sound("victory_intro", { seconds: 0.5, target: -18, notes: "quick harp + glock rise F-A-C", layers: [["harp", [["F5", 0], ["A5", 0.04], ["C6", 0.08]].map(([n, t]) => [t, n, -2])], ["glock", [[0.08, "C7", -7], [0.12, "F7", -10]]], ["kit", [[0, "tri", -16]]]] }));
// timeout: the time is up: a gentle descending bassoon line over cello pizz, ending soft (sad but kind)
add("timeout", sound("timeout", { seconds: 1.7, target: -14, notes: "descending bassoon G-F#-F-E over cello pizz, soft marimba close",
  layers: [["bassoon", [["G3", 0, -2], ["F#3", 0.22, -3], ["F3", 0.44, -3], ["E3", 0.66, -1, { dur: 0.7, rel: 0.4 }]].map(([n, t, d, x]) => [t, n, d, x ?? { dur: 0.27, rel: 0.2 }])],
    ["cello", [[0, "C4", -8], [0.66, "C3", -5]]], ["marimbaSoft", [[0.66, "G5", -12], [0.68, "C5", -12]]], ["kit", [[0.66, "fing", -20]]]] }));
// mechanic_unlock: "new feature!": harp glissando into a marimba F chord, glock arpeggio, chimes and a tambourine
add("mechanic_unlock", sound("mechanic_unlock", { seconds: 1.1, target: -13.5, notes: "harp gliss -> marimba F chord + glock arpeggio + chimes",
  layers: [["harp", ["C5", "D5", "F5", "G5", "A5", "C6"].map((n, k) => [k * 0.022, n, -7 + k * 0.5])], ["marimba", [["F5", 0.13], ["A5", 0.136], ["C6", 0.142]].map(([n, t]) => [t, n, -2])],
    ["glock", [["A6", 0.15], ["C7", 0.2], ["F7", 0.25]].map(([n, t], k) => [t, n, -6 + k])], ["kit", [[0.05, "chimes", -10], [0.13, "tamb", -8], [0.25, "tri", -12]]], ["thumpHit", [[0.13, "x", -9]]]] }));
// difficulty warnings: easy is friendly, hard adds horn and timpani, super hard is the most dramatic (still toy-sized)
add("warning_easy", sound("warning_easy", { seconds: 1.05, target: -15, notes: "friendly marimba F-C + glock + triangle",
  layers: [["marimba", [[0, "F5", -2], [0.12, "C6", 0]]], ["glock", [[0.12, "F7", -10]]], ["kit", [[0.12, "tri", -12]]]] }));
add("warning_hard", sound("warning_hard", { seconds: 1.05, target: -14, notes: "pizz + horn 'dun-DUN' D-A + timpani + tambourine",
  layers: [["horn", [[0, "D4", -4], [0.18, "A3", 0, { dur: 0.35 }]]], ["pizz", [[0, "D6", -8], [0.18, "A4", -6]]], ["timp", [[0.18, "D3", -4]]], ["kit", [[0.18, "tamb", -10]]]] }));
add("warning_super_hard", sound("warning_super_hard", { seconds: 1.05, target: -13.5, notes: "timpani roll into horn D-C#-D, crash, snare",
  layers: [["timpRoll", [[0, "D3", -8, { dur: 0.22 }]]], ["horn", [[0.0, "D4", -6, { dur: 0.1 }], [0.1, "C#4", -5, { dur: 0.1 }], [0.22, "D4", 0, { dur: 0.4 }], [0.22, "A#2", -4, { dur: 0.4 }]]], ["timp", [[0.22, "D3", -2]]],
    ["kit", [[0.22, "crash", -10], [0.22, "snare", -9]]], ["cello", [[0.22, "D3", -6]]]] }));

let n = 0;
for (const [name, p] of SOUNDS) {
  if (ONLY && !ONLY.has(name)) continue;
  const r = renderProject(p, OUT, { name, noPreview: false });
  const m = r.metrics;
  n++;
  console.log(`${name.padEnd(20)} ${String(r.seconds).padStart(5)}s  LUFS-M target ${String(p.master.target).padStart(6)}  truePeak ${String(m.truePeakDbfs).padStart(6)}  lead ${m.seam.leadingSilenceMs}ms${p.loop ? `  seam ${m.seam.ok ? "OK" : "CHECK " + JSON.stringify(m.seam)}` : ""}${r.warnings.length ? "  WARN " + r.warnings.join(" | ") : ""}`);
}
console.log(`\n${n} sounds -> ${OUT}`);
