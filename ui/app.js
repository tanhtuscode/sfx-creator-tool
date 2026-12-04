// SoundToolCreator editor: arrangement, piano roll with per-note dB/ms/pan/send, mixer, and the render's
// waveform + spectrogram. Shares the project JSON with the MCP server: both poll/save the same file.
const $ = (s) => document.querySelector(s);
const S = { path: null, p: null, rev: 0, dirty: false, track: null, sel: -1, viewBar: 1, viewBars: 4, rowTop: 0, render: null, drag: null };
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) return null; return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const nname = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const api = (u, o) => fetch(u, o).then((r) => r.json());
const spb = () => S.p.stepsPerBar ?? 16;
const tr = () => S.p?.tracks?.find((t) => t.id === S.track) ?? null;
const ins = () => (tr() ? S.p.instruments?.[tr().instrument] : null);

// ---------- load / save / poll ----------
async function listProjects() {
  const r = await api("/api/projects"), sel = $("#projectSelect");
  sel.innerHTML = r.projects.map((p) => `<option value="${p.file}">${p.file}</option>`).join("") || "<option value=''>(none)</option>";
  const want = S.path || localStorage.getItem("stc.path") || r.projects[0]?.file;
  if (want && r.projects.some((p) => p.file === want)) { sel.value = want; await open(want); }
}
async function open(path) {
  const r = await api(`/api/project?path=${encodeURIComponent(path)}`);
  if (r.error) { setStatus(r.error); return; }
  S.path = path; S.p = r.project; S.rev = r.project.rev ?? 0; S.dirty = false; S.sel = -1;
  try { localStorage.setItem("stc.path", path); } catch {}
  if (!S.p.tracks?.some((t) => t.id === S.track)) S.track = S.p.tracks?.[0]?.id ?? null;
  bindHeader(); renderTracks(); drawAll(); lastRender();
  setStatus(`${path} rev ${S.rev}`);
}
let saveTimer = null;
function changed() { S.dirty = true; drawAll(); clearTimeout(saveTimer); saveTimer = setTimeout(save, 350); }
async function save() {
  if (!S.p) return;
  const r = await api(`/api/project?path=${encodeURIComponent(S.path)}`, { method: "PUT", body: JSON.stringify(S.p) });
  if (r.ok) { S.rev = r.rev; S.p.rev = r.rev; S.dirty = false; setStatus(`${S.path} saved rev ${S.rev}`); }
}
setInterval(async () => {
  if (!S.path || S.dirty) return;
  const r = await api(`/api/project?path=${encodeURIComponent(S.path)}`);
  if (!r.error && (r.project.rev ?? 0) !== S.rev) { const keep = S.track; S.p = r.project; S.rev = r.project.rev ?? 0; if (!S.p.tracks?.some((t) => t.id === keep)) S.track = S.p.tracks?.[0]?.id ?? null; S.sel = -1; bindHeader(); renderTracks(); drawAll(); setStatus(`${S.path} updated by ${r.project.savedBy ?? "?"} (rev ${S.rev})`); lastRender(); }
}, 2000);
function setStatus(t) { $("#status").textContent = t; }

// ---------- header ----------
function bindHeader() {
  for (const k of ["name", "bpm", "swing", "bars", "key"]) $("#" + k).value = S.p[k] ?? "";
  $("#loop").checked = S.p.loop !== false;
}
for (const k of ["name", "bpm", "swing", "bars", "key"]) $("#" + k).addEventListener("change", (e) => { S.p[k] = k === "name" || k === "key" ? e.target.value : Number(e.target.value); changed(); });
$("#loop").addEventListener("change", (e) => { S.p.loop = e.target.checked; changed(); });
$("#projectSelect").addEventListener("change", (e) => open(e.target.value));
$("#newProject").addEventListener("click", async () => {
  const name = prompt("Project name (also the file name):"); if (!name) return;
  const r = await api("/api/project", { method: "POST", body: JSON.stringify({ name, path: name.replace(/[^\w.-]+/g, "_"), bpm: 120, bars: 8, swing: 0.5 }) });
  S.path = r.file; await listProjects();
});

// ---------- tracks / mixer ----------
function renderTracks() {
  const el = $("#tracks"); el.innerHTML = "";
  for (const t of S.p.tracks ?? []) {
    const d = document.createElement("div"); d.className = "track" + (t.id === S.track ? " selected" : "") + (t.mute ? " muted" : "");
    d.innerHTML = `<span class="tname" title="${t.id}">${t.name ?? t.id} <span class="tins">${t.instrument}</span></span>
      <input type="number" step="0.5" value="${t.gain ?? 0}" title="gain dB" data-k="gain">
      <input type="number" step="0.1" min="-1" max="1" value="${t.pan ?? 0}" title="pan" data-k="pan">
      <input type="number" step="0.05" min="0" max="1" value="${t.send ?? ""}" placeholder="snd" title="reverb send" data-k="send">
      <button data-k="mute" class="${t.mute ? "on" : ""}" title="mute">M</button><button data-k="solo" class="${t.solo ? "on" : ""}" title="solo">S</button>`;
    d.addEventListener("click", (e) => { if (e.target.tagName === "INPUT") return; if (e.target.tagName === "BUTTON") { t[e.target.dataset.k] = !t[e.target.dataset.k]; renderTracks(); changed(); return; } S.track = t.id; S.sel = -1; S.rowTop = 0; renderTracks(); drawAll(); });
    d.querySelectorAll("input").forEach((i) => i.addEventListener("change", () => { t[i.dataset.k] = i.value === "" ? undefined : Number(i.value); changed(); }));
    el.appendChild(d);
  }
}
$("#addTrack").addEventListener("click", () => {
  const instIds = Object.keys(S.p.instruments ?? {}); if (!instIds.length) return alert("Define an instrument first (via the MCP server, instrument_set).");
  const id = prompt("Track id:"); if (!id) return;
  const instrument = prompt(`Instrument (${instIds.join(", ")}):`, instIds[0]); if (!S.p.instruments[instrument]) return alert("unknown instrument");
  (S.p.tracks ??= []).push({ id, name: id, instrument, gain: 0, pan: 0, notes: [] }); S.track = id; renderTracks(); changed();
});

// ---------- piano roll rows ----------
function rows() {
  const t = tr(), i = ins(); if (!t || !i) return [];
  if (i.type === "kit" || i.type === "drums") return Object.keys(i.sounds ?? {}).map((k) => ({ key: k, label: k }));
  if (i.type === "kick" || i.type === "riser") return [{ key: "hit", label: i.type }];
  const ms = [...(t.notes ?? []).map((n) => midi(n.note)).filter((x) => x != null), ...Object.keys(i.samples ?? {}).map(midi).filter((x) => x != null)];
  let lo = ms.length ? Math.min(...ms) - 3 : 36, hi = ms.length ? Math.max(...ms) + 3 : 72; if (hi - lo < 24) { const c = (lo + hi) / 2; lo = Math.floor(c - 12); hi = lo + 24; }
  const out = []; for (let m = hi; m >= lo; m--) out.push({ key: nname(m), label: nname(m), midi: m }); return out;
}
const RH = 16, LEFT = 46, TOP = 18;
function geom() { const c = $("#rollCanvas"); const W = c.clientWidth, H = c.clientHeight; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } return { c, W, H, cw: (W - LEFT) / (S.viewBars * spb()) }; }
function drawRoll() {
  const { c, W, H, cw } = geom(), g = c.getContext("2d"), t = tr(), i = ins(), R = rows();
  g.fillStyle = "#101216"; g.fillRect(0, 0, W, H);
  $("#rollTitle").textContent = t ? `${t.name ?? t.id} (${i?.type ?? "?"})` : "piano roll";
  $("#rollRange").textContent = `bars ${S.viewBar}-${S.viewBar + S.viewBars - 1}`;
  if (!t) return;
  const sw = ((S.p.swing ?? 0.5) - 0.5) * 2;
  // rows
  const vis = Math.floor((H - TOP) / RH); S.rowTop = Math.max(0, Math.min(S.rowTop, Math.max(0, R.length - vis)));
  for (let r = 0; r < vis && r + S.rowTop < R.length; r++) {
    const row = R[r + S.rowTop], y = TOP + r * RH, black = row.midi != null && [1, 3, 6, 8, 10].includes(((row.midi % 12) + 12) % 12);
    g.fillStyle = black ? "#15181e" : "#1a1d24"; g.fillRect(LEFT, y, W - LEFT, RH - 1);
    g.fillStyle = row.midi != null && row.midi % 12 === 0 ? "#cfd3dc" : "#7d8494"; g.font = "10px system-ui"; g.fillText(row.label, 4, y + 11);
  }
  // grid (odd steps shifted by swing)
  for (let s = 0; s <= S.viewBars * spb(); s++) {
    const x = LEFT + (s + (s % 2 ? sw : 0)) * cw;
    g.strokeStyle = s % spb() === 0 ? "#555c6b" : s % 4 === 0 ? "#333845" : "#232730"; g.lineWidth = s % spb() === 0 ? 1.5 : 1;
    g.beginPath(); g.moveTo(x, TOP); g.lineTo(x, H); g.stroke();
    if (s % spb() === 0 && s < S.viewBars * spb()) { g.fillStyle = "#aab0bf"; g.font = "11px system-ui"; g.fillText(`bar ${S.viewBar + s / spb()}`, x + 3, 12); }
  }
  // sections
  for (const sec of S.p.sections ?? []) { const b = sec.bar - S.viewBar; if (b >= 0 && b < S.viewBars) { g.fillStyle = "#6fcf6f"; g.fillText(sec.name, LEFT + b * spb() * cw + 40, 12); } }
  // notes
  (t.notes ?? []).forEach((n, idx) => {
    const b = n.bar - S.viewBar; if (b < 0 || b >= S.viewBars) return;
    const ri = R.findIndex((r) => r.key === (i.type === "kick" || i.type === "riser" ? "hit" : n.note)) - S.rowTop; if (ri < 0 || ri >= vis) return;
    const st = b * spb() + n.step, x = LEFT + (st + (Math.floor(n.step) % 2 ? sw : 0)) * cw + (n.ms ?? 0) / 1000 * (cw / stepSec()), w = Math.max(4, (n.len ?? 1) * cw - 2), y = TOP + ri * RH;
    const lvl = Math.max(0.25, Math.min(1, 1 + (n.db ?? 0) / 24));
    g.fillStyle = idx === S.sel ? "#ffd166" : `rgba(111,207,111,${lvl})`; g.fillRect(x, y + 1, w, RH - 3);
    if (n.pan) { g.fillStyle = "#5aa9ff"; g.fillRect(x + w / 2 + n.pan * w / 2 - 1, y + 1, 2, 3); }
  });
  drawInspector();
}
const stepSec = () => (60 / (S.p.bpm ?? 120)) / (spb() / 4);
function hit(ev) {
  const { c, cw } = geom(), r = c.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, t = tr(), i = ins(), R = rows();
  if (!t || x < LEFT || y < TOP) return null;
  const sw = ((S.p.swing ?? 0.5) - 0.5) * 2, row = R[Math.floor((y - TOP) / RH) + S.rowTop]; if (!row) return null;
  const stRaw = (x - LEFT) / cw, st = Math.floor(stRaw), bar = S.viewBar + Math.floor(st / spb()), step = st % spb();
  let idx = -1, edge = false;
  (t.notes ?? []).forEach((n, k) => {
    const key = i.type === "kick" || i.type === "riser" ? "hit" : n.note; if (key !== row.key) return;
    const b = n.bar - S.viewBar, s0 = b * spb() + n.step + (Math.floor(n.step) % 2 ? sw : 0), s1 = s0 + (n.len ?? 1);
    if (stRaw >= s0 && stRaw < s1) { idx = k; edge = stRaw > s1 - Math.max(0.25, 6 / cw); }
  });
  return { bar, step, row, idx, edge, stRaw };
}
const rc = $("#rollCanvas");
rc.addEventListener("mousedown", (ev) => {
  const h = hit(ev); if (!h) return; const t = tr(), i = ins();
  if (h.idx >= 0) { S.sel = h.idx; const n = t.notes[h.idx]; S.drag = { idx: h.idx, edge: h.edge, startRaw: h.stRaw, bar0: n.bar, step0: n.step, len0: n.len ?? 1, row0: h.row.key, moved: false }; drawRoll(); return; }
  const note = i.type === "kick" || i.type === "riser" ? (i.type === "kick" ? "kick" : "riser") : h.row.key;
  (t.notes ??= []).push({ bar: h.bar, step: h.step, note, len: i.type === "riser" ? 8 : 1, db: 0 }); S.sel = t.notes.length - 1; changed();
});
window.addEventListener("mousemove", (ev) => {
  if (!S.drag) return; const h = hit(ev); if (!h) return; const t = tr(), n = t.notes[S.drag.idx], d = h.stRaw - S.drag.startRaw;
  if (S.drag.edge) n.len = Math.max(0.25, Math.round((S.drag.len0 + d) * 4) / 4);
  else { const st = Math.round(S.drag.step0 + d); const abs = (S.drag.bar0 - 1) * spb() + st; n.bar = Math.floor(abs / spb()) + 1; n.step = ((abs % spb()) + spb()) % spb(); if (ins().type !== "kit" || h.row) if (ins().type !== "kick" && ins().type !== "riser") n.note = h.row.key; }
  S.drag.moved = true; drawRoll();
});
window.addEventListener("mouseup", () => { if (S.drag) { if (S.drag.moved) changed(); S.drag = null; } });
rc.addEventListener("wheel", (ev) => { ev.preventDefault(); if (ev.shiftKey) { S.viewBar = Math.max(1, Math.min(S.p.bars, S.viewBar + (ev.deltaY > 0 ? 1 : -1))); } else S.rowTop += ev.deltaY > 0 ? 2 : -2; drawRoll(); }, { passive: false });
window.addEventListener("keydown", (ev) => { if (ev.key === "Delete" && S.sel >= 0 && tr() && document.activeElement.tagName !== "INPUT") { tr().notes.splice(S.sel, 1); S.sel = -1; changed(); } });
$("#prevBars").addEventListener("click", () => { S.viewBar = Math.max(1, S.viewBar - S.viewBars); drawRoll(); });
$("#nextBars").addEventListener("click", () => { S.viewBar = Math.min(S.p.bars, S.viewBar + S.viewBars); drawRoll(); });
$("#viewBars").addEventListener("change", (e) => { S.viewBars = Number(e.target.value); drawRoll(); });
$("#deleteNote").addEventListener("click", () => { if (S.sel >= 0 && tr()) { tr().notes.splice(S.sel, 1); S.sel = -1; changed(); } });
$("#dupBar").addEventListener("click", () => { const t = tr(); if (!t) return; const src = (t.notes ?? []).filter((n) => n.bar === S.viewBar).map((n) => ({ ...n, bar: n.bar + 1 })); t.notes = t.notes.filter((n) => n.bar !== S.viewBar + 1).concat(src); changed(); });

// ---------- inspector ----------
const NOTE_FIELDS = [["note", "text"], ["bar", "number"], ["step", "number"], ["len", "number"], ["db", "number"], ["ms", "number"], ["pan", "number"], ["send", "number"], ["att", "number"], ["rel", "number"]];
const TRACK_FIELDS = [["name", "text"], ["instrument", "text"], ["role", "text"], ["depth", "number"], ["trim", "number"], ["gain", "number"], ["pan", "number"], ["send", "number"], ["lag", "number"]];
function fields(el, obj, defs, onChange) {
  el.innerHTML = "";
  for (const [k, type] of defs) {
    const l = document.createElement("label"); l.textContent = k; const i = document.createElement("input"); i.type = type; i.step = k === "step" || k === "len" ? "0.25" : k === "pan" || k === "send" || k === "depth" ? "0.05" : k === "db" || k === "trim" ? "0.5" : "1"; i.value = obj[k] ?? "";
    if (k === "role") { i.setAttribute("list", "roleList"); i.title = "loudness role when the project's mix.auto is on"; }
    if (k === "depth") { i.min = 0; i.max = 1; i.title = "0 = front (dry, bright, loud) .. 1 = back (dark, wet, quieter)"; }
    i.addEventListener("change", () => { obj[k] = i.value === "" ? undefined : type === "number" ? Number(i.value) : i.value; onChange(); });
    el.append(l, i);
  }
}
function drawInspector() {
  const t = tr(), n = t && S.sel >= 0 ? t.notes[S.sel] : null;
  if (n) fields($("#noteFields"), n, NOTE_FIELDS, changed); else $("#noteFields").innerHTML = "<span class='hint'>select or add a note</span>";
  if (t) {
    fields($("#trackFields"), t, TRACK_FIELDS, () => { renderTracks(); changed(); });
    const l = document.createElement("label"); l.textContent = "fx"; const ta = document.createElement("textarea"); ta.rows = 4; ta.value = t.fx ? JSON.stringify(t.fx) : ""; ta.title = "hp, lp, res, auto[{bar,step,hz}], drive, duck{source,db,release}, haas, width, gain, delay";
    ta.addEventListener("change", () => { try { t.fx = ta.value.trim() ? JSON.parse(ta.value) : undefined; ta.style.borderColor = ""; changed(); } catch { ta.style.borderColor = "#ffb454"; } });
    $("#trackFields").append(l, ta);
  } else $("#trackFields").innerHTML = "";
  const i = ins(); $("#instrumentInfo").textContent = i ? JSON.stringify({ type: i.type, lag: i.lag, gain: i.gain, send: i.send, samples: i.samples ? Object.keys(i.samples) : undefined, sounds: i.sounds ? Object.keys(i.sounds) : undefined }, null, 1) : "";
}

// ---------- arrangement ----------
function drawArrange() {
  const c = $("#arrangeCanvas"), tracks = S.p.tracks ?? [], BW = 40, RH2 = 24, W = Math.max(400, LEFT + S.p.bars * BW), H = 20 + tracks.length * RH2;
  c.width = W; c.height = H; const g = c.getContext("2d");
  g.fillStyle = "#101216"; g.fillRect(0, 0, W, H);
  for (let b = 0; b < S.p.bars; b++) { const x = LEFT + b * BW; g.strokeStyle = b % 4 === 0 ? "#555c6b" : "#2a2e38"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); if (b % 4 === 0) { g.fillStyle = "#aab0bf"; g.font = "10px system-ui"; g.fillText(b + 1, x + 2, 10); } }
  for (const sec of S.p.sections ?? []) { const x = LEFT + (sec.bar - 1) * BW; g.fillStyle = "rgba(111,207,111,.15)"; g.fillRect(x, 0, (sec.bars ?? 1) * BW, 20); g.fillStyle = "#6fcf6f"; g.fillText(sec.name, x + 3, 18); }
  if (S.viewBar) { g.fillStyle = "rgba(255,209,102,.08)"; g.fillRect(LEFT + (S.viewBar - 1) * BW, 20, S.viewBars * BW, H - 20); }
  tracks.forEach((t, r) => {
    const y = 20 + r * RH2; g.fillStyle = t.id === S.track ? "#1c2436" : r % 2 ? "#141720" : "#171a22"; g.fillRect(0, y, W, RH2 - 1);
    g.fillStyle = t.mute ? "#555" : "#6fcf6f";
    for (const n of t.notes ?? []) { const x = LEFT + ((n.bar - 1) + n.step / spb()) * BW, h = Math.max(3, Math.min(RH2 - 6, 12 + (n.db ?? 0))); g.fillRect(x, y + RH2 - 3 - h, Math.max(2, ((n.len ?? 1) / spb()) * BW - 1), h); }
  });
}
$("#arrangeCanvas").addEventListener("click", (ev) => {
  const r = ev.target.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, tracks = S.p.tracks ?? [];
  const ti = Math.floor((y - 20) / 24); if (ti >= 0 && ti < tracks.length) { S.track = tracks[ti].id; S.sel = -1; renderTracks(); }
  const b = Math.floor((x - LEFT) / 40) + 1; if (b >= 1 && b <= S.p.bars) S.viewBar = b - ((b - 1) % S.viewBars);
  drawAll();
});
function drawAll() { if (!S.p) return; drawArrange(); drawRoll(); }
window.addEventListener("resize", drawAll);

// ---------- render / playback ----------
$("#render").addEventListener("click", async () => {
  if (!S.path) return; if (S.dirty) await save();
  $("#render").disabled = true; setStatus("rendering...");
  const r = await api(`/api/render?path=${encodeURIComponent(S.path)}`, { method: "POST" });
  $("#render").disabled = false;
  if (r.error) { setStatus("render failed: " + r.error); return; }
  showRender(r.wavUrl, r.pngUrl, r.metrics, r.warnings, r.mix); setStatus(`rendered ${r.seconds}s`);
});
async function lastRender() { const r = await api(`/api/last-render?path=${encodeURIComponent(S.path)}`); if (r.exists) showRender(r.wavUrl, r.pngUrl, r.metrics, r.warnings ?? [], r.mix); else renderMixMap(null); }
function showRender(wavUrl, pngUrl, m, warnings, mixReport = null) {
  const a = $("#audio"); a.src = wavUrl; a.loop = S.p.loop !== false; $("#play").disabled = false;
  if (pngUrl) $("#preview").src = pngUrl;
  if (m) {
    $("#renderInfo").textContent = `${m.lufs} LUFS  peak ${m.truePeakDbfs} dBFS  range ${m.loudnessRange} LU  seam ${m.seam.ok ? "ok" : "CHECK"}  onsets ${m.onsetCount}` + (warnings?.length ? `\n${warnings.length} warning(s): ${warnings.slice(0, 3).join(" | ")}` : "");
    const el = $("#metrics"); el.innerHTML = ""; const med = m.medianSegmentDb;
    for (const s of m.perSegment) { const d = document.createElement("div"); d.className = "bar" + (s.rmsDb < med - 3 ? " low" : ""); d.style.height = `${Math.max(4, 50 + (s.rmsDb + 10) * 2.5)}px`; d.title = `bar ${s.bar ?? s.second}: ${s.rmsDb} dB, centroid ${s.centroidHz} Hz, sub ${s.bands.sub} bass ${s.bands.bass}`; d.innerHTML = `<span>${s.bar ?? s.second}</span>`; el.appendChild(d); }
  }
  renderMixMap(mixReport);
  const ruler = $("#barRuler"); ruler.innerHTML = ""; for (let b = 0; b < S.p.bars; b += 4) { const s = document.createElement("span"); s.style.left = `${(b / S.p.bars) * 100}%`; s.textContent = b + 1; ruler.appendChild(s); }
}
// mix map: one row per track - level vs the loudest (bar), depth (front..back), reverb amount, main band; then flags
function renderMixMap(mx) {
  const el = $("#mixmap"); if (!el) return; el.innerHTML = ""; if (!mx?.tracks?.length) return;
  const rows = mx.tracks.map((t) => { const w = Math.max(2, 100 + (t.relDb ?? -40) * 3.3); return `<tr><td>${t.id}</td><td class="dim">${t.role ?? "-"}</td><td><div class="lvl" style="width:${w}%"></div><span>${t.relDb ?? "-"} dB</span></td><td><div class="dep"><i style="left:${(t.depth ?? 0) * 100}%"></i></div></td><td class="dim">${t.reverbDb == null || t.reverbDb < -60 ? "dry" : t.reverbDb + " dB"}</td><td class="dim">${t.mainBand}</td></tr>`; }).join("");
  el.innerHTML = `<table><tr><th>track</th><th>role</th><th>level vs loudest</th><th>front - back</th><th>reverb</th><th>band</th></tr>${rows}</table>` + (mx.flags ?? []).map((f) => `<div class="warn">${f}</div>`).join("");
}
$("#play").addEventListener("click", () => { const a = $("#audio"); if (a.paused) a.play(); else a.pause(); });
const a = $("#audio"); a.addEventListener("play", () => ($("#play").textContent = "Pause")); a.addEventListener("pause", () => ($("#play").textContent = "Play"));
(function tick() { const ph = $("#playhead"); if (a.duration && !a.paused) { ph.style.display = "block"; ph.style.left = `${(a.currentTime / a.duration) * 100}%`; } requestAnimationFrame(tick); })();
$("#previewWrap").addEventListener("click", (ev) => { const r = ev.currentTarget.getBoundingClientRect(); if (a.duration) a.currentTime = ((ev.clientX - r.left) / r.width) * a.duration; });

listProjects();
