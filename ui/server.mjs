#!/usr/bin/env node
// Editor server: serves the browser DAW and a small JSON API over the same project files the MCP server edits.
//   node ui/server.mjs            -> http://localhost:4321   (STC_UI_PORT, STC_PROJECTS)
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, resolve, dirname, extname, isAbsolute, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { renderProject } from "../engine/render.mjs";
import { summary, newProject } from "../engine/score.mjs";
import { LIBS } from "../engine/engine.mjs";
import * as lib from "../engine/library.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), UI = join(ROOT, "ui"), PROJECTS = process.env.STC_PROJECTS || join(ROOT, "projects");
const PORT = Number(process.env.STC_UI_PORT || 4321);
mkdirSync(PROJECTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".wav": "audio/wav", ".ogg": "audio/ogg", ".png": "image/png", ".md": "text/markdown" };
const projPath = (p) => { let f = isAbsolute(p) ? p : join(PROJECTS, p); if (!/\.json$/i.test(f)) f += ".json"; return f; };
const json = (res, code, body) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const allowed = (f) => { const r = resolve(f); return r.startsWith(ROOT) || r.startsWith(resolve(PROJECTS)) || Object.values(LIBS).some((d) => r.startsWith(resolve(d))); };
const body = (req) => new Promise((ok, no) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } }); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://x`), q = Object.fromEntries(url.searchParams);
  try {
    if (url.pathname === "/api/projects") return json(res, 200, { folder: PROJECTS, projects: readdirSync(PROJECTS).filter((f) => f.endsWith(".json")).map((f) => ({ file: f, mtime: statSync(join(PROJECTS, f)).mtimeMs })) });
    if (url.pathname === "/api/project" && req.method === "GET") {
      const f = projPath(q.path); if (!existsSync(f)) return json(res, 404, { error: "not found" });
      const p = JSON.parse(readFileSync(f, "utf8")); return json(res, 200, { file: f, mtime: statSync(f).mtimeMs, project: p, summary: summary(p) });
    }
    if (url.pathname === "/api/project" && req.method === "PUT") {
      const f = projPath(q.path), p = await body(req); p.rev = (p.rev ?? 0) + 1; p.savedBy = "editor"; p.savedAt = new Date().toISOString();
      writeFileSync(f, JSON.stringify(p, null, 1)); return json(res, 200, { ok: true, rev: p.rev, mtime: statSync(f).mtimeMs });
    }
    if (url.pathname === "/api/project" && req.method === "POST") {
      const o = await body(req), f = projPath(o.path || o.name), p = newProject(o); writeFileSync(f, JSON.stringify(p, null, 1)); return json(res, 200, { file: basename(f) });
    }
    if (url.pathname === "/api/render" && req.method === "POST") {
      const f = projPath(q.path), p = JSON.parse(readFileSync(f, "utf8")), out = join(dirname(f), "out");
      const r = renderProject(p, out, { name: basename(f, ".json") });
      return json(res, 200, { ...r, events: undefined, wavUrl: `/api/file?path=${encodeURIComponent(r.wav)}&v=${Date.now()}`, pngUrl: r.png ? `/api/file?path=${encodeURIComponent(r.png)}&v=${Date.now()}` : null });
    }
    if (url.pathname === "/api/last-render") {
      const f = projPath(q.path), base = basename(f, ".json"), wav = join(dirname(f), "out", `${base}.wav`), png = join(dirname(f), "out", "preview", `${base}.png`);
      if (!existsSync(wav)) return json(res, 200, { exists: false });
      const rep = join(dirname(f), "out", `${base}.report.json`), report = existsSync(rep) ? JSON.parse(readFileSync(rep, "utf8")) : {};
      return json(res, 200, { exists: true, metrics: report.metrics ?? null, mix: report.mix ?? null, warnings: report.warnings ?? [], wavUrl: `/api/file?path=${encodeURIComponent(wav)}&v=${statSync(wav).mtimeMs}`, pngUrl: existsSync(png) ? `/api/file?path=${encodeURIComponent(png)}&v=${statSync(wav).mtimeMs}` : null, mtime: statSync(wav).mtimeMs });
    }
    if (url.pathname === "/api/file") {
      const f = resolve(q.path); if (!allowed(f) || !existsSync(f)) return json(res, 403, { error: "not allowed" });
      res.writeHead(200, { "content-type": MIME[extname(f).toLowerCase()] ?? "application/octet-stream", "cache-control": "no-store", "accept-ranges": "bytes" }); return res.end(readFileSync(f));
    }
    if (url.pathname === "/api/samples") return json(res, 200, { lib: q.lib, files: lib.cached(q.lib || "vcsl"), tunings: lib.tunings() });
    if (url.pathname === "/api/guide") { res.writeHead(200, { "content-type": "text/markdown" }); return res.end(readFileSync(join(ROOT, "mcp", "guide.md"))); }
    // static
    let file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    file = join(UI, file);
    if (!file.startsWith(UI) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "text/plain", "cache-control": "no-store" }); res.end(readFileSync(file));
  } catch (e) { json(res, 500, { error: e.message, stack: e.stack }); }
}).listen(PORT, () => console.log(`SoundToolCreator editor: http://localhost:${PORT}  (projects: ${PROJECTS})`));
