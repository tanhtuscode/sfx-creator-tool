// Instrument sources:
//   - CC0 libraries fetched one file at a time into a cache shared with the sound-maker skill (~/.cache/sound-maker/samples/<lib>)
//       vsco: VSCO 2 Community Edition (github.com/sgossner/VSCO-2-CE) - chamber orchestra, mallets, percussion
//       vcsl: Versilian Community Sample Library (github.com/sgossner/VCSL) - world/modern: kalimba, pianos, sax, drums, TX81Z
//   - whole SFZ instruments from those repos (the .sfz plus every sample it references, folder structure kept) for sfizz
//   - the user's local libraries listed in engine/libraries.local.json (any folder of wav/ogg/flac/mp3)
//   - measured tunings (engine/tunings.json)
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative, sep, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { CACHE, LIBS } from "./engine.mjs";

const REPOS = { vsco: ["sgossner/VSCO-2-CE", "master"], vcsl: ["sgossner/VCSL", "master"] };
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "..");
export const TUNINGS_FILE = join(HERE, "tunings.json"), SFZ_CACHE = join(CACHE, "sfz");
// engine/libraries.json is the shared registry (in git); engine/libraries.local.json holds this machine's own
// sample folders and plugin paths (gitignored) and overrides shared entries with the same id.
export const REGISTRY_FILE = join(HERE, "libraries.json"), LOCAL_REGISTRY_FILE = join(HERE, "libraries.local.json");

// "~/x" -> home folder; with base, relative paths resolve against it (registry paths are relative to the repo root)
export const expandHome = (p) => (typeof p === "string" && (p === "~" || p.startsWith("~/") || p.startsWith("~\\")) ? join(homedir(), p.slice(2)) : p);
const repoPath = (p) => { const e = expandHome(p); return typeof e === "string" && !isAbsolute(e) ? resolve(ROOT, e) : e; };
// the inverse for paths written into project files, so they work on any machine
export const portablePath = (p) => { const h = homedir(), r = relative(h, p); return r && !r.startsWith("..") && !isAbsolute(r) ? `~/${r.split(sep).join("/")}` : p; };

const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {});
const byId = (...lists) => { const m = new Map(); for (const x of lists.flat().filter(Boolean)) m.set(x.id, { ...m.get(x.id), ...x }); return [...m.values()]; };
export const localRegistry = () => readJson(LOCAL_REGISTRY_FILE);
export function registry() {
  const shared = readJson(REGISTRY_FILE), own = localRegistry();
  return {
    local: byId(shared.local, own.local).map((l) => ({ ...l, root: repoPath(l.root) })),
    avoid: [...(shared.avoid ?? []), ...(own.avoid ?? [])],
    plugins: byId(shared.plugins, own.plugins).map((p) => ({ ...p, path: repoPath(p.path) })),
  };
}

export function libDir(lib) { if (!LIBS[lib]) throw new Error(`lib must be one of: ${Object.keys(LIBS).join(", ")}, local`); return LIBS[lib]; }

async function tree(lib, refresh = false) {
  const [repo, branch] = REPOS[lib], file = join(CACHE, "trees", `${lib}.json`);
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers: { "User-Agent": "sound-tool-creator" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const t = (await res.json()).tree;
  mkdirSync(join(CACHE, "trees"), { recursive: true });
  writeFileSync(file, JSON.stringify(t));
  return t;
}
const wavsOf = (t) => t.filter((x) => x.type === "blob" && /\.wav$/i.test(x.path));
const AUDIO = /\.(wav|ogg|flac|mp3|aif|aiff)$/i;

export async function dirs(lib, prefix = "", depth = 3) {
  if (lib === "local") return localIndex().filter((x) => x.dir).map((x) => x.rel).filter((p) => p.startsWith(prefix) && p.split("/").length <= depth);
  libDir(lib);
  return (await tree(lib)).filter((x) => x.type === "tree" && x.path.startsWith(prefix) && x.path.split("/").length <= depth).map((x) => x.path);
}
export async function ls(lib, folder) {
  const pre = folder.replace(/\/?$/, "/");
  if (lib === "local") return localIndex().filter((x) => !x.dir && x.rel.startsWith(pre) && !x.rel.slice(pre.length).includes("/")).map((x) => ({ name: x.rel.slice(pre.length), kb: x.kb, file: x.rel }));
  libDir(lib);
  return wavsOf(await tree(lib)).filter((x) => x.path.startsWith(pre)).map((x) => ({ name: x.path.slice(pre.length).replace(/\.wav$/i, ""), kb: Math.round(x.size / 1024) }));
}
export async function search(lib, regex, limit = 200) {
  const re = new RegExp(regex, "i");
  if (lib === "local") return localIndex().filter((x) => !x.dir && re.test(x.rel)).slice(0, limit).map((x) => ({ file: x.rel, kb: x.kb, root: x.root }));
  libDir(lib);
  return wavsOf(await tree(lib)).filter((x) => re.test(x.path)).slice(0, limit).map((x) => ({ path: x.path, kb: Math.round(x.size / 1024) }));
}
export async function sfzList(lib, regex = ".") {
  libDir(lib);
  const re = new RegExp(regex, "i");
  return (await tree(lib)).filter((x) => x.type === "blob" && /\.sfz$/i.test(x.path) && re.test(x.path)).map((x) => ({ path: x.path, kb: Math.round(x.size / 1024), cached: existsSync(join(SFZ_CACHE, lib, x.path)) }));
}
export function cached(lib) { const d = libDir(lib); return existsSync(d) ? readdirSync(d).filter((f) => /\.wav$/i.test(f)).map((f) => f.replace(/\.wav$/i, "")) : []; }

// the user's local libraries: recursive index (relative paths with forward slashes), cached per process
let LOCAL = null;
export function localRoots() { return registry().local ?? []; }
export function localIndex(refresh = false) {
  if (LOCAL && !refresh) return LOCAL;
  LOCAL = [];
  for (const l of localRoots()) {
    if (!existsSync(l.root)) continue;
    const walk = (dir) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, f.name), rel = relative(l.root, p).split(sep).join("/"); if (f.isDirectory()) { LOCAL.push({ rel, dir: true, root: l.id }); walk(p); } else if (AUDIO.test(f.name)) LOCAL.push({ rel, kb: Math.round(statSync(p).size / 1024), root: l.id }); } };
    walk(l.root);
  }
  return LOCAL;
}

// download every .wav whose repo path matches any regex; returns the base names (what an instrument's `file` field uses)
export async function get(lib, patterns) {
  const dest = libDir(lib), [repo, branch] = REPOS[lib];
  const res = patterns.map((r) => new RegExp(r, "i")), pick = wavsOf(await tree(lib)).filter((x) => res.some((r) => r.test(x.path)));
  if (!pick.length) throw new Error("no .wav paths match; browse with dirs/ls/search first");
  const names = new Map(), warnings = [];
  for (const x of pick) { const b = x.path.split("/").pop(); if (names.has(b)) warnings.push(`two files named ${b}: ${names.get(b)} | ${x.path} - only one lives in the flat cache; use a tighter regex`); names.set(b, x.path); }
  mkdirSync(dest, { recursive: true });
  const have = new Set(readdirSync(dest));
  let got = 0, mb = 0;
  const files = [];
  for (const x of pick) {
    const b = x.path.split("/").pop();
    files.push({ file: b.replace(/\.wav$/i, ""), path: x.path, cached: have.has(b) });
    if (have.has(b)) continue;
    const r = await fetch(rawUrl(repo, branch, x.path));
    if (!r.ok) { warnings.push(`FAIL ${r.status} ${x.path}`); continue; }
    writeFileSync(join(dest, b), Buffer.from(await r.arrayBuffer()));
    got++; mb += x.size / 1048576;
  }
  return { matched: pick.length, downloaded: got, mb: +mb.toFixed(1), dir: dest, files, warnings };
}
const rawUrl = (repo, branch, path) => `https://raw.githubusercontent.com/${repo}/${branch}/${path.split("/").map(encodeURIComponent).join("/")}`;

// download a whole SFZ instrument: the .sfz (+ #includes) and every sample it references, keeping the repo's folder layout,
// into ~/.cache/sound-maker/sfz/<lib>/<repo path>. Returns the local .sfz path for an { type: "sfz" } instrument.
export async function getSfz(lib, sfzPath) {
  libDir(lib);
  const [repo, branch] = REPOS[lib], t = await tree(lib), blobs = new Map(t.filter((x) => x.type === "blob").map((x) => [x.path.toLowerCase(), x]));
  const base = join(SFZ_CACHE, lib), fetched = [], missing = [];
  let bytes = 0;
  async function pull(repoPath) {
    const b = blobs.get(repoPath.toLowerCase());
    if (!b) { missing.push(repoPath); return null; }
    const local = join(base, b.path);
    if (!existsSync(local)) { mkdirSync(dirname(local), { recursive: true }); const r = await fetch(rawUrl(repo, branch, b.path)); if (!r.ok) { missing.push(`${repoPath} (${r.status})`); return null; } writeFileSync(local, Buffer.from(await r.arrayBuffer())); bytes += b.size; fetched.push(b.path); }
    return local;
  }
  const norm = (p) => p.replace(/\\/g, "/").replace(/\/+/g, "/").split("/").filter((s) => s && s !== ".").join("/");
  async function parse(repoPath) {
    const local = await pull(repoPath); if (!local) return;
    const dir = dirname(repoPath).replace(/\\/g, "/"), text = readFileSync(local, "utf8");
    let defPath = "";
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/\/\/.*$/, "");
      const inc = /#include\s+"([^"]+)"/.exec(line); if (inc) { await parse(norm(`${dir}/${inc[1]}`)); continue; }
      const dp = /default_path=([^\s]+(?:\s+[^\s=]+)*?)(?=\s+\w+=|$)/.exec(line); if (dp) defPath = dp[1].replace(/\\/g, "/");
      for (const m of line.matchAll(/sample=([^=]+?)(?=\s+\w+=|\s*$)/g)) { const s = m[1].trim().replace(/\\/g, "/"); if (/^\*/.test(s)) continue; await pull(norm(`${dir}/${defPath}${defPath && !defPath.endsWith("/") ? "/" : ""}${s}`)); }
    }
  }
  await parse(sfzPath);
  return { sfz: portablePath(join(base, sfzPath)), downloaded: fetched.length, mb: +(bytes / 1048576).toFixed(1), missing: missing.slice(0, 20), missingCount: missing.length };
}

// Build an SFZ instrument from a repo folder's file names (the repos ship WAVs only). Reads the note (_C4_), velocity
// layer (v1..v4 / vl1..vl3 / p|mp|mf|f|ff) and round robin (rr1..) from each name, downloads the folder with its layout
// into ~/.cache/sound-maker/sfz/<lib>/, and writes <folder>.sfz with key ranges, velocity splits and seq round robins.
// transpose: semitones to add to the name's pitch (VCSL/VSCO names usually sit one octave low -> 12).
export async function buildSfz(lib, folder, { transpose = 0, regex = null, release = 0.4, ampVeltrack = 60, name = null } = {}) {
  libDir(lib);
  const [repo, branch] = REPOS[lib], pre = folder.replace(/\/?$/, "/"), re = regex ? new RegExp(regex, "i") : null;
  const files = wavsOf(await tree(lib)).filter((x) => x.path.startsWith(pre) && (!re || re.test(x.path)));
  if (!files.length) throw new Error(`no .wav files under ${pre}`);
  const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, toMidi = (n) => { const m = /^([A-G])(#?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PCN[m[1]] + (m[2] ? 1 : 0); };
  const VEL = { ppp: 1, pp: 1, p: 1, mp: 2, mf: 2, f: 3, ff: 4, fff: 4 };
  const regions = [];
  for (const f of files) {
    const base = f.path.split("/").pop().replace(/\.wav$/i, ""), note = /(?:^|[_\-\s])([A-G]#?-?\d)(?=[_\-\s.]|$)/.exec(base)?.[1];
    if (!note) continue;
    const vel = Number(/(?:^|[_\-])v(?:l)?(\d)(?=[_\-]|$)/i.exec(base)?.[1] ?? VEL[/(?:^|[_\-])(ppp|pp|p|mp|mf|f|ff|fff)(?=[_\-]|$)/i.exec(base)?.[1]?.toLowerCase()] ?? 0);
    const rr = Number(/(?:^|[_\-])(?:rr|var|rr_)(\d)(?=[_\-]|$)/i.exec(base)?.[1] ?? 1); // rr1.. or var1.. = alternate takes
    regions.push({ path: f.path, key: toMidi(note) + transpose, vel, rr });
  }
  if (!regions.length) throw new Error("no file names with a note (like _C4_) under that folder");
  // download with layout
  const base = join(SFZ_CACHE, lib); let got = 0, bytes = 0;
  for (const f of files) { const local = join(base, f.path); if (existsSync(local)) continue; mkdirSync(dirname(local), { recursive: true }); const r = await fetch(rawUrl(repo, branch, f.path)); if (!r.ok) continue; writeFileSync(local, Buffer.from(await r.arrayBuffer())); got++; bytes += f.size; }
  // key ranges: each pitch covers halfway to its neighbours; velocity: layers split evenly; rr: seq_position
  const keys = [...new Set(regions.map((r) => r.key))].sort((a, b) => a - b), vels = [...new Set(regions.map((r) => r.vel))].sort((a, b) => a - b), nv = vels.length;
  const lines = [`// built by SoundToolCreator from ${lib}:${pre} (${regions.length} samples, ${keys.length} pitches, ${nv} velocity layer(s))`, `<control> default_path=`, `<global> ampeg_release=${release} amp_veltrack=${ampVeltrack}`];
  for (const key of keys) {
    const i = keys.indexOf(key), lo = i === 0 ? Math.max(0, key - 12) : Math.floor((keys[i - 1] + key) / 2) + 1, hi = i === keys.length - 1 ? Math.min(127, key + 12) : Math.floor((key + keys[i + 1]) / 2);
    for (const [vi, vel] of vels.entries()) {
      const rrs = regions.filter((r) => r.key === key && r.vel === vel).sort((a, b) => a.rr - b.rr); if (!rrs.length) continue;
      const lovel = Math.round((vi / nv) * 127) + (vi ? 1 : 0), hivel = Math.round(((vi + 1) / nv) * 127);
      rrs.forEach((r, k) => lines.push(`<region> sample=${r.path.replace(/\//g, "\\")} pitch_keycenter=${key} lokey=${lo} hikey=${hi} lovel=${lovel} hivel=${hivel}${rrs.length > 1 ? ` seq_length=${rrs.length} seq_position=${k + 1}` : ""}`));
    }
  }
  const sfz = join(base, `${(name ?? pre.replace(/\/$/, "").split("/").pop()).replace(/[^\w.-]+/g, "_")}.sfz`);
  writeFileSync(sfz, lines.join("\n") + "\n");
  return { sfz: portablePath(sfz), regions: regions.length, pitches: keys.map((k) => k), velocityLayers: nv, downloaded: got, mb: +(bytes / 1048576).toFixed(1), note: "sample paths are relative to the sfz cache root; load with { type: \"sfz\", sfz }" };
}

// measured tunings: file base name -> { root, cents, method, note }
export function tunings() { return existsSync(TUNINGS_FILE) ? JSON.parse(readFileSync(TUNINGS_FILE, "utf8")) : {}; }
export function rememberTuning(file, entry) { const t = tunings(); t[file.replace(/\.wav$/i, "")] = entry; writeFileSync(TUNINGS_FILE, JSON.stringify(t, null, 1)); }
