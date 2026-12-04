// Smoke test: start the MCP server over stdio, list tools, build a tiny project through the tools, render it.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), tmp = join(ROOT, "test", "tmp");
mkdirSync(tmp, { recursive: true });
const client = new Client({ name: "smoke", version: "0.0.1" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(ROOT, "mcp", "server.mjs")], env: { ...process.env, STC_PROJECTS: tmp } }));
const tools = (await client.listTools()).tools.map((t) => t.name);
console.log("tools:", tools.join(", "));
const call = async (name, args) => { const r = await client.callTool({ name, arguments: args }); const t = r.content.find((c) => c.type === "text")?.text ?? ""; if (r.isError) throw new Error(`${name}: ${t}`); return { text: t, image: r.content.find((c) => c.type === "image") }; };

console.log((await call("project_new", { path: "smoke", name: "Smoke", bpm: 124, bars: 2, swing: 0.55, key: "C" })).text.slice(0, 200));
console.log((await call("instrument_set", { path: "smoke", id: "keys", instrument: { type: "sampler", lag: 6, send: 0.3, samples: { C4: { file: "FMPiano_C4_vl2" }, E4: { file: "FMPiano_E4_vl2" } } } })).text);
console.log((await call("instrument_set", { path: "smoke", id: "kick", instrument: { type: "kick", gain: -4 } })).text);
console.log((await call("track_set", { path: "smoke", id: "keys", instrument: "keys", gain: -6 })).text);
console.log((await call("track_set", { path: "smoke", id: "kick", instrument: "kick" })).text);
console.log((await call("notes_add", { path: "smoke", track: "kick", notes: [0, 4, 8, 12].flatMap((s) => [1, 2].map((bar) => ({ bar, step: s, note: "kick", db: s === 0 ? 0 : -1.5 }))) })).text);
console.log((await call("notes_add", { path: "smoke", track: "keys", notes: [{ bar: 1, step: 2, note: "C4", len: 2, db: 0 }, { bar: 1, step: 2, note: "E4", len: 2, db: -2, ms: 6 }, { bar: 1, step: 10, note: "D4", len: 1, db: -3 }, { bar: 2, step: 2, note: "F4", len: 4, db: 0 }] })).text);
const r = await call("render", { path: "smoke", image: true });
console.log(r.text.split("\n").slice(0, 6).join("\n"), "\nimage:", r.image ? `${Math.round(r.image.data.length / 1024)} KB png` : "none");
console.log((await call("sample_measure", { files: ["FMPiano_C4_vl2"], mode: "pitch" })).text);
console.log((await call("library_browse", { lib: "vcsl", search: "Kalimba.*Kenya.*C#4", })).text.slice(0, 300));
await client.close();
console.log("smoke OK");
