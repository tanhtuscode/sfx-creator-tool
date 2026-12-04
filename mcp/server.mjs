#!/usr/bin/env node
// SoundToolCreator MCP server (stdio). Gives an agent a DAW it can compose in note by note with real instruments,
// and perception it can trust: every render returns loudness, per-bar balance, onsets, seam checks and the
// waveform + spectrogram image.
//   claude mcp add sound-tool -- node <path to this repo>/mcp/server.mjs
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve, dirname, isAbsolute, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { LIBS, locate } from "../engine/engine.mjs";
import { newProject, summary, DEFAULTS } from "../engine/score.mjs";
import { renderProject } from "../engine/render.mjs";
import { analyzeAudio, describe, measurePitch, measurePeaks, measureEnv } from "../engine/analyze.mjs";
import * as lib from "../engine/library.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), PROJECTS = process.env.STC_PROJECTS || join(ROOT, "projects");
const UI_URL = `http://localhost:${process.env.STC_UI_PORT || 4321}`;
mkdirSync(PROJECTS, { recursive: true });

const projPath = (p) => { let f = isAbsolute(p) ? p : join(PROJECTS, p); if (!/\.json$/i.test(f)) f += ".json"; return f; };
function load(p) { const f = projPath(p); if (!existsSync(f)) throw new Error(`project not found: ${f} (projects live in ${PROJECTS}; create one with project_new)`); return JSON.parse(readFileSync(f, "utf8")); }
function save(p, proj) { const f = projPath(p); proj.rev = (proj.rev ?? 0) + 1; proj.savedBy = "agent"; proj.savedAt = new Date().toISOString(); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(proj, null, 1)); return f; }
const text = (t) => ({ content: [{ type: "text", text: typeof t === "string" ? t : JSON.stringify(t, null, 1) }] });
const image = (png) => ({ type: "image", data: readFileSync(png).toString("base64"), mimeType: "image/png" });
const fail = (e) => ({ content: [{ type: "text", text: `error: ${e.message ?? e}` }], isError: true });
const wrap = (fn) => async (a) => { try { return await fn(a); } catch (e) { return fail(e); } };
const track = (proj, id) => { const t = (proj.tracks ??= []).find((x) => x.id === id); if (!t) throw new Error(`track "${id}" not found (tracks: ${proj.tracks.map((x) => x.id).join(", ") || "none"})`); return t; };

const NOTE = z.object({
  bar: z.number().int().min(1).optional().describe("1-based bar (or use t)"),
  step: z.number().min(0).optional().describe("16th-note slot in the bar, 0..15 (fractions allowed)"),
  t: z.number().min(0).optional().describe("start time in seconds instead of bar/step (SFX, stings; set project seconds)"),
  dur: z.number().min(0).optional().describe("length in seconds instead of len"),
  note: z.string().describe("pitch like C4 / F#2 for sampler, sub and bubble; a sound name for a kit; any text for kick/riser"),
  len: z.number().min(0).optional().describe("length in steps (omit = natural sample length; needed for sub decay and riser duration)"),
  db: z.number().optional().describe("level offset in dB (0 = instrument/track level); shape phrases with this"),
  ms: z.number().optional().describe("timing nudge in ms (+ late, - early), on top of the instrument lag and swing"),
  pan: z.number().min(-1).max(1).optional(), send: z.number().min(0).max(1).optional().describe("reverb send 0..1"),
  att: z.number().min(0).optional().describe("fade-in seconds"), rel: z.number().min(0).optional().describe("release seconds when cut by len"),
  from: z.number().optional().describe("riser start Hz"), to: z.number().optional().describe("riser end Hz"), hz: z.number().optional().describe("kick pitch override"),
  vel: z.number().optional().describe("MIDI velocity for sfz/vst/juno (else derived from db)"),
}).passthrough().describe("extra keys are kept: blip notes may carry any blip parameter (wave, f0, f1, arp, filter, ...)");
const SAMPLE = z.object({ file: z.string().describe("sample file base name in the cache (from library_fetch), or an absolute path"), root: z.string().optional().describe("MEASURED real pitch of the file, e.g. C5"), cents: z.number().optional() });
const FX = z.object({
  hp: z.number().optional().describe("high-pass Hz"), lp: z.number().optional().describe("low-pass Hz"), res: z.number().optional().describe("low-pass resonance 0..1"),
  eq: z.array(z.object({ type: z.enum(["bell", "lowshelf", "highshelf", "highpass", "lowpass"]).default("bell"), f: z.number(), g: z.number().optional().describe("dB"), q: z.number().optional() })).optional().describe("EQ bands: carve each track its own range (e.g. pads bell 2.6k -4 to make room for the lead, keys bell 350 -3 for mud)"),
  comp: z.object({ threshold: z.number().optional().describe("dB below this track's peak"), ratio: z.number().optional(), attack: z.number().optional(), release: z.number().optional(), knee: z.number().optional(), makeup: z.number().optional(), mix: z.number().optional().describe("0..1, <1 = parallel") }).optional(),
  hall: z.number().optional().describe("send to the long hall reverb 0..1 (depth adds to it)"),
  auto: z.array(z.object({ bar: z.number(), step: z.number().optional(), hz: z.number() })).optional().describe("low-pass cutoff automation points (log-interpolated): filter sweeps for breakdowns/builds"),
  drive: z.number().optional().describe("saturation pre-gain, >1 (1.3 gentle, 2.5 crunchy)"),
  duck: z.object({ source: z.string().describe("track id whose note onsets trigger the duck (usually the kick)"), db: z.number().optional().describe("depth dB (4-8 for bass/chords)"), attack: z.number().optional(), hold: z.number().optional(), release: z.number().optional().describe("seconds, 0.12-0.25 for a pump") }).optional(),
  haas: z.number().optional().describe("ms: widen a mono source (5-15)"), width: z.number().optional().describe("stereo width 0 (mono) .. 2 (wide)"),
  gain: z.number().optional().describe("post-FX gain dB"), delay: z.number().optional().describe("send to the tempo-synced delay 0..1"),
}).describe("per-track channel strip in this order: hp, eq, depth shelves, lp/auto, comp, drive, duck, haas, width, gain; delay and hall are post-fader sends");
const INSTRUMENT = z.object({
  type: z.enum(["sampler", "kit", "drums", "reese", "organ", "vowel", "juno", "blip", "sub", "kick", "riser", "bubble", "vst", "sfz"]),
  wave: z.enum(["sine", "triangle", "saw", "square", "noise", "white"]).optional().describe("blip: oscillator (noise = pitched sample-and-hold retro noise)"),
  f0: z.number().optional().describe("blip: start Hz"), f1: z.number().optional().describe("blip: end Hz (sweep)"), sweep: z.number().optional().describe("blip: f1 = f0 * sweep when the note gives a pitch"),
  hold: z.number().optional(), duty: z.number().optional(), dutyEnd: z.number().optional(), vibDepth: z.number().optional(), vibRate: z.number().optional(),
  arp: z.array(z.tuple([z.number(), z.number()])).optional().describe("blip: [[seconds, pitch ratio]] jumps (coin: [[0.075, 1.335]])"),
  filter: z.object({ mode: z.enum(["low", "band", "high"]).optional(), from: z.number().optional(), to: z.number().optional(), res: z.number().optional() }).optional().describe("blip: swept filter"),
  bits: z.number().optional(), decimate: z.number().optional(), repeat: z.number().optional(), total: z.number().optional(),
  saw: z.number().optional(), pulse: z.number().optional(), pwm: z.number().optional(), pwmLfo: z.number().optional(), hpf: z.number().optional(), filterEnv: z.number().optional(), keyTrack: z.number().optional(),
  sustain: z.number().optional(), release: z.number().optional(), lfoRate: z.number().optional(), lfoDelay: z.number().optional(), dcoLfo: z.number().optional(), chorus: z.number().optional().describe("juno: 0 off, 1 chorus I, 2 chorus II"), octave: z.number().optional(),
  plugin: z.string().optional().describe("vst: path to a .vst3 / .dll, or a plugin id from plugins_list"), host: z.enum(["auto", "pedalboard", "dawdreamer"]).optional().describe("vst: pedalboard for VST3, dawdreamer for VST2 .dll (auto picks by extension)"),
  preset: z.string().optional().describe("vst: preset file (.vstpreset / .fxp) to load"), params: z.record(z.string(), z.any()).optional().describe("vst: parameter name -> value"),
  sfz: z.string().optional().describe("sfz: path to a .sfz file (from library_fetch_sfz) rendered with sfizz_render"), quality: z.number().optional(),
  lag: z.number().optional().describe("ms this player sits behind (+) or ahead (-) of the grid"),
  gain: z.number().optional(), pan: z.number().optional(), send: z.number().optional(), rel: z.number().optional(), att: z.number().optional(),
  maxShift: z.number().optional().describe("semitones a note may be re-pitched from the nearest sample before a warning (default 3)"),
  trim: z.boolean().optional().describe("false keeps a sample's slow natural swell (bowed vibes, glasses)"),
  samples: z.record(z.string(), SAMPLE).optional().describe("sampler: keyed by the sample's real pitch, e.g. { \"C4\": { file, root, cents } }"),
  sounds: z.record(z.string(), z.object({ file: z.string().optional(), kind: z.enum(["kick", "snare", "clap", "hatC", "hatO", "rim", "maracas", "shaker", "tom", "cowbell"]).optional().describe("drums: synthesized voice"), tune: z.number().optional(), decay: z.number().optional().describe("seconds"), tone: z.number().optional().describe("0..1 brightness/click"), db: z.number().optional(), pan: z.number().optional(), send: z.number().optional(), len: z.number().optional().describe("seconds (kit)"), rel: z.number().optional() })).optional().describe("kit: sound name -> recorded file; drums: sound name -> synthesized kind + params"),
  detune: z.number().optional().describe("reese: cents between the saws (12-40)"), cutoff: z.number().optional().describe("reese: low-pass start Hz"), cutoffEnd: z.number().optional().describe("reese: low-pass settle Hz"), res: z.number().optional(), voices: z.number().optional(), sub: z.number().optional().describe("reese: sine sub level dB"),
  drawbars: z.array(z.number()).optional().describe("organ: 9 drawbars 0-8 (16' 5 1/3' 8' 4' 2 2/3' 2' 1 3/5' 1 1/3' 1')"), click: z.number().optional(), vibrato: z.number().optional(), rate: z.number().optional(),
  vowel: z.enum(["ah", "oo", "eh", "ee", "oh", "uh"]).optional(), bright: z.number().optional(),
  hz: z.number().optional().describe("kick: base pitch Hz (54)"), drop: z.number().optional().describe("kick: pitch drop ratio (2.6); sub: 0.12"), drive: z.number().optional().describe("soft clip (kick 1.7, sub 1.15)"),
  decay: z.number().optional().describe("seconds (kick 0.095; sub when a note has no len)"), decayPerLen: z.number().optional().describe("sub: decay = note length * this (0.6)"), maxDecay: z.number().optional(),
  from: z.number().optional(), to: z.number().optional(), glide: z.number().optional(),
}).passthrough();

const server = new McpServer({ name: "sound-tool-creator", version: "0.1.0" });
const GUIDE = readFileSync(join(ROOT, "mcp", "guide.md"), "utf8");

server.tool("guide", "Read first: how to compose here so it sounds played (instrument choice, measuring samples, dynamics, micro-timing, swing, section variety) and how to read a render's numbers and picture.", {}, wrap(async () => text(GUIDE)));

server.tool("project_new", "Create a project file (the shared score the editor, renderer and this server all use). Returns its path and summary.",
  { path: z.string().describe("file name (in the projects folder) or absolute path"), name: z.string(), bpm: z.number().default(120), bars: z.number().int().default(8), swing: z.number().min(0.5).max(0.75).default(0.5), key: z.string().default(""), loop: z.boolean().default(true), stepsPerBar: z.number().int().default(16) },
  wrap(async ({ path, stepsPerBar, ...o }) => { const p = newProject(o); p.stepsPerBar = stepsPerBar; const f = save(path, p); return text({ file: f, ui: UI_URL, summary: summary(p) }); }));

server.tool("project_list", "List project files in the projects folder.", {}, wrap(async () => text({ folder: PROJECTS, projects: readdirSync(PROJECTS).filter((f) => f.endsWith(".json")) })));

server.tool("project_get", "Get a project: summary (tracks, note counts, instruments, sections) or the full JSON.",
  { path: z.string(), full: z.boolean().default(false) }, wrap(async ({ path, full }) => { const p = load(path); return text(full ? p : summary(p)); }));

server.tool("project_set", "Patch top-level project settings: name, bpm, bars, seconds (fixed length for SFX/stings; notes then use t/dur), swing, key, loop, loopTail, fade, notes, master {norm: 'momentary' + target (loudest-moment LUFS, for SFX: UI -18..-24, pickups -15..-16, hits -16, explosions -12)}, feel {ms, db}, mix {auto: true = stage every track to its role's loudness, anchorLufs, targets: {role: LU}}, reverb (short room for close parts) {rt60, wet, bright, dark, darkTime, predelay, hp}, hall (long dark reverb for far parts) {rt60, wet, bright, dark, predelay, hp}, delay {steps, feedback, db, lp, hp, pingpong, send} (tempo-synced send delay; tracks feed it with fx.delay), glue {threshold, ratio, attack, release, knee} (master bus compressor), master {lufs, ceiling, treble, trebleHz, bass, bassHz, highpass, lowpass}, sections [{name, bar, bars}].",
  { path: z.string(), patch: z.record(z.string(), z.any()) },
  wrap(async ({ path, patch }) => { const p = load(path); for (const [k, v] of Object.entries(patch)) p[k] = v && typeof v === "object" && !Array.isArray(v) && p[k] && typeof p[k] === "object" ? { ...p[k], ...v } : v; save(path, p); return text(summary(p)); }));

server.tool("instrument_set", "Create or replace an instrument. Types: sampler (real pitched samples keyed by measured root), kit (recorded drum sounds), drums (synthesized 909/808-style voices: kick snare clap hatC hatO rim maracas shaker tom cowbell), reese (detuned-saw bass with sub), organ (drawbar organ stabs), vowel (formant 'vocal' stab), sub (sine bass), kick (thump), riser, bubble. With measure=true, any sampler sample without a root is pitch-measured and known tunings are applied.",
  { path: z.string(), id: z.string(), instrument: INSTRUMENT, measure: z.boolean().default(true) },
  wrap(async ({ path, id, instrument, measure }) => {
    const p = load(path), notes = [];
    if (instrument.type === "sampler" && instrument.samples) {
      const known = lib.tunings(), fixed = {};
      for (const [k, s] of Object.entries(instrument.samples)) {
        const base = basename(s.file).replace(/\.wav$/i, ""), t = known[base];
        let root = s.root, cents = s.cents ?? 0;
        if (!root && t) { root = t.root; cents = t.cents; notes.push(`${base}: known tuning ${root} ${cents}c`); }
        else if (!root && measure) { const m = measurePitch(locate(s.file, Object.values(LIBS))); root = m.note; cents = m.cents; notes.push(`${base}: measured ${m.text} (check with sample_measure peaks if it is a bell/bar)`); }
        if (!root) root = k;
        fixed[root] = { file: s.file, root, cents };
        if (root !== k) notes.push(`sample key ${k} re-keyed to its real root ${root}`);
      }
      instrument.samples = fixed;
    }
    const avoid = (lib.registry().avoid ?? []), hit = avoid.find((a) => new RegExp(a.match, "i").test(JSON.stringify(instrument)));
    if (hit) throw new Error(`instrument uses an excluded source (${hit.match}): ${hit.reason}`);
    if (instrument.type === "kit") for (const s of Object.values(instrument.sounds ?? {})) locate(s.file, [...Object.values(LIBS), ...lib.localRoots().map((l) => l.root)]);
    if (instrument.type === "sfz" && !existsSync(instrument.sfz ?? "")) throw new Error(`sfz file not found: ${instrument.sfz} (use library_sfz fetch)`);
    (p.instruments ??= {})[id] = instrument;
    save(path, p);
    return text({ instrument: id, notes, summary: summary(p).instruments[id] });
  }));

server.tool("instrument_remove", "Remove an instrument.", { path: z.string(), id: z.string() }, wrap(async ({ path, id }) => { const p = load(path); delete p.instruments?.[id]; save(path, p); return text(summary(p)); }));

server.tool("track_set", "Create or update a track (a lane that plays one instrument, with its own channel strip). role decides its loudness when project mix.auto is on (kick bass sub snare clap drums lead vocal keys chords arp layer perc hats strings pad texture fx); depth 0 front (dry, bright, loud) .. 1 back (dark, wet, quieter); trim dB on top of the role level. gain dB, pan -1..1, send 0..1 (room reverb), lag ms, mute/solo, fx strip.",
  { path: z.string(), id: z.string(), name: z.string().optional(), instrument: z.string().optional(), role: z.enum(["kick", "bass", "sub", "snare", "clap", "drums", "lead", "vocal", "keys", "chords", "arp", "layer", "perc", "hats", "strings", "pad", "texture", "fx"]).optional(), depth: z.number().min(0).max(1).optional(), trim: z.number().optional(), gain: z.number().optional(), pan: z.number().optional(), send: z.number().optional(), mute: z.boolean().optional(), solo: z.boolean().optional(), lag: z.number().optional(), color: z.string().optional(), fx: FX.optional() },
  wrap(async ({ path, id, ...o }) => {
    const p = load(path); let t = (p.tracks ??= []).find((x) => x.id === id);
    if (!t) { t = { id, name: id, instrument: o.instrument ?? "", gain: 0, pan: 0, mute: false, solo: false, notes: [] }; p.tracks.push(t); }
    for (const [k, v] of Object.entries(o)) if (v !== undefined) t[k] = v;
    if (!p.instruments?.[t.instrument]) throw new Error(`instrument "${t.instrument}" does not exist (define it with instrument_set first)`);
    save(path, p); return text(summary(p).tracks.find((x) => x.id === id));
  }));

server.tool("track_remove", "Remove a track and its notes.", { path: z.string(), id: z.string() }, wrap(async ({ path, id }) => { const p = load(path); track(p, id); p.tracks = p.tracks.filter((t) => t.id !== id); save(path, p); return text(summary(p)); }));

server.tool("notes_add", "Add notes to a track (batch). Optionally clear a bar range on that track first (clearBars: [from, to]) so a pattern can be rewritten.",
  { path: z.string(), track: z.string(), notes: z.array(NOTE).min(1), clearBars: z.tuple([z.number().int(), z.number().int()]).optional() },
  wrap(async ({ path, track: id, notes, clearBars }) => {
    const p = load(path), t = track(p, id);
    if (clearBars) t.notes = (t.notes ?? []).filter((n) => n.bar < clearBars[0] || n.bar > clearBars[1]);
    (t.notes ??= []).push(...notes); t.notes.sort((a, b) => a.bar - b.bar || a.step - b.step);
    save(path, p); return text({ track: id, added: notes.length, total: t.notes.length });
  }));

server.tool("notes_remove", "Remove notes from a track by bar range, optionally only certain steps or one note name.",
  { path: z.string(), track: z.string(), bars: z.tuple([z.number().int(), z.number().int()]), steps: z.array(z.number()).optional(), note: z.string().optional() },
  wrap(async ({ path, track: id, bars, steps, note }) => {
    const p = load(path), t = track(p, id), before = t.notes?.length ?? 0;
    t.notes = (t.notes ?? []).filter((n) => !(n.bar >= bars[0] && n.bar <= bars[1] && (!steps || steps.includes(n.step)) && (!note || n.note === note)));
    save(path, p); return text({ track: id, removed: before - t.notes.length, total: t.notes.length });
  }));

server.tool("notes_list", "List a track's notes (optionally a bar range).", { path: z.string(), track: z.string(), bars: z.tuple([z.number().int(), z.number().int()]).optional() },
  wrap(async ({ path, track: id, bars }) => { const t = track(load(path), id); return text((t.notes ?? []).filter((n) => !bars || (n.bar >= bars[0] && n.bar <= bars[1]))); }));

server.tool("render", "Render the project to WAV + OGG and return what an agent needs instead of ears: loudness, per-bar level and band balance, onsets vs the swung grid, loop-seam check, warnings, and the waveform+spectrogram image.",
  { path: z.string(), outDir: z.string().optional().describe("default <projects>/out"), name: z.string().optional(), image: z.boolean().default(true) },
  wrap(async ({ path, outDir, name, image: withImage }) => {
    const p = load(path), out = outDir ? resolve(outDir) : join(dirname(projPath(path)), "out");
    const r = renderProject(p, out, { name: name ?? basename(projPath(path), ".json") });
    const { mixTable } = await import("../engine/render.mjs");
    const body = [describe(r.metrics), "mix map (loudness vs the loudest track, depth, reverb vs dry, main band):", mixTable(r.mix), `events: ${r.eventCount}`, `wav: ${r.wav}`, `ogg: ${r.ogg}`, r.png ? `preview: ${r.png}` : "", r.warnings.length ? `WARNINGS:\n  ${r.warnings.join("\n  ")}` : "no warnings", `listen/edit in the editor: ${UI_URL}`].filter(Boolean).join("\n");
    return { content: [{ type: "text", text: body }, ...(withImage && r.png ? [image(r.png)] : [])] };
  }));

server.tool("analyze_audio", "Analyze any WAV (a render, a reference, a stem): loudness, per-bar or per-second level, band balance, spectral centroid, onsets (vs grid when bpm given), loop seam; plus its waveform+spectrogram image.",
  { file: z.string(), bpm: z.number().optional(), bars: z.number().int().optional(), swing: z.number().optional(), stepsPerBar: z.number().int().default(16), image: z.boolean().default(true) },
  wrap(async ({ file, bpm, bars, swing, stepsPerBar, image: withImage }) => {
    const { preview } = await import("../engine/engine.mjs");
    const a = analyzeAudio(resolve(file), { bpm: bpm ?? null, bars: bars ?? null, swing: swing ?? 0.5, stepsPerBar });
    let png = null;
    if (withImage) { png = join(dirname(resolve(file)), `${basename(file).replace(/\.\w+$/, "")}.analysis.png`); preview(resolve(file), png); }
    return { content: [{ type: "text", text: describe(a) + (png ? `\npreview: ${png}` : "") }, ...(png ? [image(png)] : [])] };
  }));

server.tool("library_browse", "Browse sample sources: vcsl (world/modern CC0 - kalimba, pianos, sax, drums, TX81Z), vsco (CC0 orchestra, mallets, percussion), local (the user's own folders from engine/libraries.json, e.g. the game SFX pack: gun foley, Kenney UI/sci-fi, explosions, coins). Give prefix+depth for folders, folder for its files, or search for a regex over paths. Local files are used in instruments by their relative path (e.g. \"guns/ak47/ak47_shoot.ogg\").",
  { lib: z.enum(["vcsl", "vsco", "local"]), prefix: z.string().optional(), depth: z.number().int().default(3), folder: z.string().optional(), search: z.string().optional(), limit: z.number().int().default(200) },
  wrap(async ({ lib: l, prefix, depth, folder, search, limit }) => {
    if (l === "local" && !search && !folder && !prefix) return text({ roots: lib.localRoots(), files: lib.localIndex().filter((x) => !x.dir).length, folders: lib.localIndex().filter((x) => x.dir && x.rel.split("/").length <= 2).map((x) => x.rel) });
    if (search) return text(await lib.search(l, search, limit));
    if (folder) return text(await lib.ls(l, folder));
    return text(await lib.dirs(l, prefix ?? "", depth));
  }));

server.tool("library_local_add", "Register one of the user's own sample folders (wav/ogg/flac/mp3, any depth) as a local library.",
  { id: z.string(), root: z.string(), note: z.string().optional() },
  wrap(async ({ id, root, note }) => { const own = lib.localRegistry(); if (!existsSync(root)) throw new Error(`folder not found: ${root}`); own.local = (own.local ?? []).filter((l) => l.id !== id).concat([{ id, root: resolve(root), note }]); writeFileSync(lib.LOCAL_REGISTRY_FILE, JSON.stringify(own, null, 1)); lib.localIndex(true); return text({ roots: lib.registry().local, files: lib.localIndex().filter((x) => !x.dir).length }); }));

server.tool("library_sfz", "Whole instruments for the sfizz sampler (round robins + velocity layers handled by the player). build: give a repo folder (from library_browse dirs, e.g. \"Brass/Trumpet/stac\" or \"Idiophones/Struck Idiophones/Vibraphone/Soft Mallets\"); its WAVs are downloaded with their layout and an .sfz is generated from the file names (note, v1..v4 / vl1..vl3 / p..ff velocity, rr round robins). transpose = semitones to correct octave-low names (usually 12). fetch: download an existing .sfz and its samples. Returns the local .sfz path for an { type: \"sfz\", sfz } instrument.",
  { lib: z.enum(["vcsl", "vsco"]), build: z.string().optional().describe("repo folder to build an .sfz from"), transpose: z.number().default(12), regex: z.string().optional().describe("only files matching (e.g. \"_v3_|_vl3_\" for the loud layer only)"), release: z.number().default(0.4), name: z.string().optional(), fetch: z.string().optional().describe("exact repo path of an existing .sfz") },
  wrap(async ({ lib: l, build, transpose, regex, release, name, fetch: f }) => { if (build) return text(await lib.buildSfz(l, build, { transpose, regex, release, name })); if (f) return text(await lib.getSfz(l, f)); return text({ hint: "pass build=<repo folder> or fetch=<.sfz path>", sfzFilesInRepo: await lib.sfzList(l, ".") }); }));

server.tool("plugins_list", "Instrument plugins known to this machine: the registry in engine/libraries.json (Dexed, Surge XT, sfizz, the free Ample Sound instruments) plus anything found in the standard VST3/VST2 folders, with host and whether the file is installed.", {},
  wrap(async () => { const { listPlugins } = await import("../engine/vst.mjs"); return text(listPlugins()); }));

server.tool("library_fetch", "Download samples whose repo path matches any regex (case-insensitive) into the shared cache. Returns the file base names to use in instruments. Already-cached files are not re-downloaded.",
  { lib: z.enum(["vcsl", "vsco"]), patterns: z.array(z.string()).min(1) }, wrap(async ({ lib: l, patterns }) => text(await lib.get(l, patterns))));

server.tool("library_cached", "List sample files already in the cache for a library.", { lib: z.enum(["vcsl", "vsco"]) }, wrap(async ({ lib: l }) => text({ dir: LIBS[l], files: lib.cached(l) })));

server.tool("sample_measure", "Measure samples before using them: pitch (YIN: winds, strings, brass, keys), peaks (strongest partials: bells, bars, kalimba, timpani, glasses), env (level every 50 ms: swells, sweeps). Pass cached base names or absolute paths. Results are remembered in tunings.",
  { files: z.array(z.string()).min(1), mode: z.enum(["pitch", "peaks", "env"]).default("pitch"), lo: z.number().default(100), hi: z.number().default(2000) },
  wrap(async ({ files, mode, lo, hi }) => {
    const out = [];
    for (const f of files) {
      const file = locate(f, Object.values(LIBS));
      const r = mode === "pitch" ? measurePitch(file) : mode === "peaks" ? measurePeaks(file, lo, hi) : measureEnv(file);
      if (mode === "pitch") lib.rememberTuning(basename(file), { root: r.note, cents: r.cents, method: "yin" });
      if (mode === "peaks" && r.peaks[0]) lib.rememberTuning(basename(file), { root: r.peaks[0].name, cents: r.peaks[0].cents, method: "peaks" });
      out.push(r);
    }
    return text(out);
  }));

server.tool("tunings_get", "Known measured tunings (file -> real root + cents).", { filter: z.string().optional() }, wrap(async ({ filter }) => { const t = lib.tunings(); return text(filter ? Object.fromEntries(Object.entries(t).filter(([k]) => new RegExp(filter, "i").test(k))) : t); }));

// ---------- music theory (engine/theory.mjs): compute harmony instead of guessing ----------
const theory = () => import("../engine/theory.mjs");
server.tool("theory_scale", "Notes of a scale/mode at an octave (major, minor, harmonicMinor, melodicMinor, dorian, phrygian, lydian, mixolydian, pentMinor, pentMajor, blues).",
  { root: z.string(), mode: z.string().default("minor"), octave: z.number().int().default(4) }, wrap(async ({ root, mode, octave }) => text((await theory()).scale(root, mode, octave))));
server.tool("theory_chord", "Pitches of a chord symbol (Am9, Fmaj7, G13, E7b9, Bbmaj9, Dm7/F, Esus4, C69 ...) at an octave.",
  { symbol: z.string(), octave: z.number().int().default(3) }, wrap(async ({ symbol, octave }) => { const c = (await theory()).chord(symbol, octave); return text({ symbol: c.symbol, root: c.root, quality: c.quality, bass: c.bass, notes: c.notes }); }));
server.tool("theory_progression", "Roman numerals in a key -> chord symbols. Numerals read against the major scale; in minor keys III/VI/VII (or bIII/bVI/bVII) are the natural-minor degrees. Lowercase = minor, extensions allowed (i9, iv7, ii7b5, V7b9, bVII13), secondary dominants V/iv.",
  { numerals: z.array(z.string()), key: z.string(), mode: z.string().default("minor") }, wrap(async ({ numerals, key, mode }) => text((await theory()).progression(numerals, key, mode))));
server.tool("theory_voicelead", "Voice-lead a chord sequence: for each chord the 3-5 note voicing (within low..high) that moves least from the previous one, keeping 3rd, 7th and 9th. Use the result as the note sets for piano/organ/pad tracks.",
  { chords: z.array(z.string()), low: z.string().default("F3"), high: z.string().default("G5"), voices: z.number().int().default(4), start: z.array(z.string()).optional().describe("previous voicing to continue from") },
  wrap(async ({ chords, low, high, voices, start }) => text((await theory()).voiceLeadProgression(chords, { low, high, voices, start }))));
server.tool("theory_tensions", "What a melody may do over a chord: chord tones (safe), colour tones (9, 11/#11, 13: the emotional notes), avoid notes; optionally classify a list of candidate notes.",
  { chord: z.string(), key: z.string().optional(), mode: z.string().default("minor"), notes: z.array(z.string()).optional() },
  wrap(async ({ chord: c, key, mode, notes }) => { const t = (await theory()).tensions(c, key ?? null, mode); return text({ chord: c, chordTones: t.chordTones, colourTones: t.colourTones, avoid: t.avoid, classified: notes ? Object.fromEntries(notes.map((n) => [n, t.classify(n)])) : undefined }); }));
server.tool("theory_melody_check", "Check a melody against its chords: role of each note (chord/colour/passing/avoid/outside), leaps, and flags for strong beats on non-chord tones or unresolved leaps.",
  { events: z.array(z.object({ note: z.string(), chord: z.string(), strong: z.boolean().optional().describe("on a strong beat") })), key: z.string(), mode: z.string().default("minor") },
  wrap(async ({ events, key, mode }) => text((await theory()).checkMelody(events, key, mode))));
server.tool("theory_templates", "Progression templates by feel/genre (uk-garage-soulful, uk-garage-gospel-lift, garage-tension-release, house-disco, jazzy-house, melancholy-pop, uplifting, dark-2step) resolved to a key, with notes on why they work.",
  { key: z.string().default("A"), name: z.string().optional() }, wrap(async ({ key, name: n }) => { const t = await theory(); return text(n ? t.template(n, key) : Object.fromEntries(Object.keys(t.TEMPLATES).map((k) => [k, t.template(k, key)]))); }));

server.tool("ui_info", "Where the human editor is and how to start it (it shows the same project file, with waveform/spectrogram, piano roll and mixer).", {},
  wrap(async () => text({ url: UI_URL, start: `node ${join(ROOT, "ui", "server.mjs")}`, projectsFolder: PROJECTS, note: "The editor polls the project file; edits made here appear within 2 s, and edits made in the editor are saved to the same file." })));

server.resource("guide", "soundtool://guide", { description: "Composition and verification guide" }, async () => ({ contents: [{ uri: "soundtool://guide", mimeType: "text/markdown", text: GUIDE }] }));

await server.connect(new StdioServerTransport());
void DEFAULTS;
