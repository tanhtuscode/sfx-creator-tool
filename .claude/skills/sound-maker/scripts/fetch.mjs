#!/usr/bin/env node
// Browse and download individual samples from the free CC0 libraries on GitHub, into a shared cache
// (~/.cache/sound-maker/samples/<lib>, or $SOUND_MAKER_CACHE) so every session reuses what was fetched before.
//
//   node fetch.mjs <lib> dirs [prefix] [--depth N]   list folders (default depth 3)
//   node fetch.mjs <lib> ls <folderPrefix>           list .wav files in a folder, with sizes
//   node fetch.mjs <lib> get <regex> [<regex>...]    download every .wav whose repo path matches (case-insensitive)
//   node fetch.mjs <lib> where                       print the local folder
//   add --refresh to re-read the repo's file list
// libs: vsco (VSCO 2 Community Edition: orchestra, mallets, percussion) | vcsl (Versilian Community Sample Library: world,
// keys, kalimba, glasses, vibes, hand percussion). Both are CC0: free for commercial use, no credit needed.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CACHE, LIBS } from "./engine.mjs";

const REPOS = { vsco: ["sgossner/VSCO-2-CE", "master"], vcsl: ["sgossner/VCSL", "master"] };
const args = process.argv.slice(2), refresh = args.includes("--refresh");
const di = args.indexOf("--depth"), depth = di < 0 ? 3 : Number(args.splice(di, 2)[1]);
const [lib, cmd, ...rest] = args.filter((a) => a !== "--refresh");
if (!REPOS[lib]) { console.error("lib must be one of: " + Object.keys(REPOS).join(", ")); process.exit(1); }
const [repo, branch] = REPOS[lib], dest = LIBS[lib];

async function tree() {
  const file = join(CACHE, "trees", `${lib}.json`);
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { headers: { "User-Agent": "sound-maker" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const t = (await res.json()).tree;
  mkdirSync(join(CACHE, "trees"), { recursive: true });
  writeFileSync(file, JSON.stringify(t));
  return t;
}

const t = await tree();
const wavs = t.filter((x) => x.type === "blob" && /\.wav$/i.test(x.path));
if (cmd === "where") console.log(dest);
else if (cmd === "dirs") {
  const pre = rest[0] ?? "";
  t.filter((x) => x.type === "tree" && x.path.startsWith(pre) && x.path.split("/").length <= depth).forEach((x) => console.log(x.path));
} else if (cmd === "ls") {
  const pre = rest[0].replace(/\/?$/, "/");
  wavs.filter((x) => x.path.startsWith(pre)).forEach((x) => console.log(`${x.path.slice(pre.length)}  ${Math.round(x.size / 1024)}k`));
} else if (cmd === "get") {
  const res = rest.map((r) => new RegExp(r, "i")), pick = wavs.filter((x) => res.some((r) => r.test(x.path)));
  if (!pick.length) { console.error("no .wav paths match; browse with dirs/ls first"); process.exit(1); }
  const names = new Map();
  for (const x of pick) { const b = x.path.split("/").pop(); if (names.has(b)) console.warn(`warning: two files named ${b}:\n  ${names.get(b)}\n  ${x.path}\n  only one can live in the flat cache; pick one with a tighter regex`); names.set(b, x.path); }
  mkdirSync(dest, { recursive: true });
  const have = new Set(readdirSync(dest));
  let got = 0, mb = 0;
  for (const x of pick) {
    const b = x.path.split("/").pop();
    if (have.has(b)) continue;
    const url = `https://raw.githubusercontent.com/${repo}/${branch}/${x.path.split("/").map(encodeURIComponent).join("/")}`;
    const r = await fetch(url);
    if (!r.ok) { console.error(`FAIL ${r.status} ${x.path}`); continue; }
    writeFileSync(join(dest, b), Buffer.from(await r.arrayBuffer()));
    got++; mb += x.size / 1048576;
  }
  console.log(`${pick.length} matched, ${got} downloaded (${mb.toFixed(1)} MB), in ${dest}`);
  pick.forEach((x) => console.log("  " + x.path.split("/").pop().replace(/\.wav$/i, "")));
} else {
  console.error("usage: node fetch.mjs <vsco|vcsl> dirs [prefix] [--depth N] | ls <folder> | get <regex>... | where  [--refresh]");
  process.exit(1);
}
