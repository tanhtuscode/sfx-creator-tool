// Music theory for the agent: scales, chord symbols -> pitches, roman-numeral progressions in a key, voice leading
// (nearest voicing with no parallel-fifth check needed for stabs), tensions per chord, melody checks, and emotion/genre
// progression templates. Pure functions, no audio.
import { midi, name } from "./engine.mjs";

const PC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B", Fb: "E" };
export const pcOf = (n) => { const m = /^([A-G])([#b]?)/.exec(n); if (!m) throw new Error(`bad pitch ${n}`); let p = PC.indexOf(m[1]); if (m[2] === "#") p += 1; if (m[2] === "b") p -= 1; return ((p % 12) + 12) % 12; };
const norm = (n) => FLAT[n] ?? n;

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], melodicMinor: [0, 2, 3, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentMinor: [0, 3, 5, 7, 10], pentMajor: [0, 2, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10],
};
export function scale(root, mode = "minor", octave = 4) {
  const iv = SCALES[mode]; if (!iv) throw new Error(`unknown scale ${mode}; one of ${Object.keys(SCALES).join(", ")}`);
  const r = pcOf(root), base = 12 * (octave + 1) + r;
  return iv.map((i) => name(base + i));
}

// chord quality -> intervals (semitones from root); extensions add on top
const Q = {
  "": [0, 4, 7], maj: [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], "5": [0, 7],
  "6": [0, 4, 7, 9], m6: [0, 3, 7, 9], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], mMaj7: [0, 3, 7, 11], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], "7sus4": [0, 5, 7, 10],
  "9": [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], "69": [0, 4, 7, 9, 14], m69: [0, 3, 7, 9, 14],
  "11": [0, 4, 7, 10, 14, 17], m11: [0, 3, 7, 10, 14, 17], "13": [0, 4, 7, 10, 14, 21], maj13: [0, 4, 7, 11, 14, 21], m13: [0, 3, 7, 10, 14, 21],
  "7b9": [0, 4, 7, 10, 13], "7#9": [0, 4, 7, 10, 15], "7#11": [0, 4, 7, 10, 18], maj7s11: [0, 4, 7, 11, 18], "7b13": [0, 4, 7, 10, 20],
};
// "Am9", "Fmaj7", "G13", "E7b9", "Bbmaj9", "Dm7/F" -> { root, quality, bass, pitches (octave-less semitones), notes at an octave }
export function chord(symbol, octave = 3) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(symbol.trim());
  if (!m) throw new Error(`bad chord symbol "${symbol}"`);
  const [, root, qRaw, bass] = m, q = qRaw.replace(/Δ/g, "maj").replace(/-/g, "m").replace(/^M(?=\d)/, "maj").replace(/^min/, "m").replace(/^ø/, "m7b5").replace(/^°/, "dim").replace(/#11$/, "s11").replace(/^maj7s11$/, "maj7s11");
  const iv = Q[q] ?? Q[q.replace("s11", "#11")]; if (!iv) throw new Error(`unknown chord quality "${qRaw}" in ${symbol}; known: ${Object.keys(Q).join(" ")}`);
  const r = pcOf(root), base = 12 * (octave + 1) + r;
  return { symbol, root: norm(root), quality: q || "maj", bass: bass ? norm(bass) : null, intervals: iv, notes: iv.map((i) => name(base + i)), pcs: iv.map((i) => (r + i) % 12) };
}

// roman numerals in a key: "i", "VI", "iv7", "V7", "bVII", "ii7b5", "V/iv" (secondary dominant) -> chord symbol
const DEG = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
export function roman(numeral, key, mode = "minor") {
  // numerals are read against the MAJOR scale, so in minor keys III, VI, VII (and bIII, bVI, bVII, both common) are the
  // natural-minor degrees (C, F, G in A minor); bII is the Neapolitan (Bb), #iv the raised fourth
  const k = pcOf(key), MAJ = [0, 2, 4, 5, 7, 9, 11], minorish = /minor|dorian|phrygian/.test(mode) && mode !== "melodicMinor";
  const m = /^(b|#)?([ivIV]+)(.*?)(?:\/(b|#)?([ivIV]+))?$/.exec(numeral.trim()); if (!m) throw new Error(`bad numeral ${numeral}`);
  const [, acc, num, ext, acc2, of] = m;
  const degreePc = (n, a) => { const d = DEG[n.toLowerCase()]; let semis = MAJ[d]; if (minorish && [2, 5, 6].includes(d)) semis -= 1; else if (a === "b") semis -= 1; if (a === "#") semis += 1; return (k + semis + 12) % 12; };
  let rootPc = degreePc(num, acc), quality = ext;
  const lower = num === num.toLowerCase();
  if (of) { rootPc = (degreePc(of, acc2) + 7) % 12; quality = ext || "7"; } // V/x = dominant of x
  else if (!ext) quality = lower ? "m" : "";
  else if (lower && Q["m" + ext]) quality = "m" + ext; // ii7 -> m7, ii7b5 -> m7b5, iv9 -> m9
  return `${PC[rootPc]}${quality}`;
}
export const progression = (numerals, key, mode = "minor") => numerals.map((n) => roman(n, key, mode));

// voice leading: given the previous voicing (note names) and a chord, pick the inversion/spread whose notes move least
export function voiceLead(prevNotes, chordSymbol, { low = "F3", high = "G5", voices = 4 } = {}) {
  const ch = chord(chordSymbol), lo = midi(low), hi = midi(high), pcs = [...new Set(ch.pcs)];
  const pool = []; for (let m = lo; m <= hi; m++) if (pcs.includes(m % 12)) pool.push(m);
  const prev = (prevNotes ?? []).map(midi);
  const combos = (arr, k, start = 0, cur = []) => k === 0 ? [cur] : arr.slice(start).flatMap((v, i) => combos(arr, k - 1, start + i + 1, [...cur, v]));
  // guide tones (3rd, 7th) and the 9th when the chord has one must be present; no doubled pitch classes
  const r = pcOf(ch.root), must = ch.intervals.filter((i) => [3, 4, 10, 11, 14].includes(i)).map((i) => (r + i) % 12);
  let best = null;
  for (const c of combos(pool, Math.min(voices, pool.length))) {
    const covered = new Set(c.map((m) => m % 12)); if (covered.size < c.length) continue;
    if (must.some((pc) => !covered.has(pc)) && must.length <= c.length) continue;
    if (pcs.length <= voices && covered.size < pcs.length) continue;
    if (c.some((v, i) => i && v - c[i - 1] < 2)) continue;
    const cost = prev.length ? c.reduce((s, v, i) => s + Math.min(...prev.map((p) => Math.abs(p - v))), 0) + Math.abs((c[c.length - 1] - (prev[prev.length - 1] ?? c[c.length - 1]))) * 0.5 : Math.abs(c[0] - lo - 5) + Math.abs(c[c.length - 1] - hi + 5);
    if (!best || cost < best.cost) best = { cost, notes: c.map(name) };
  }
  return best ? { chord: chordSymbol, notes: best.notes, movement: +best.cost.toFixed(1) } : { chord: chordSymbol, notes: ch.notes, movement: null };
}
export function voiceLeadProgression(symbols, opts = {}) { const out = []; let prev = opts.start ?? null; for (const s of symbols) { const v = voiceLead(prev, s, opts); out.push(v); prev = v.notes; } return out; }

// what a melody may do over a chord: chord tones (safe), colour tones (9 11 13 = emotion), avoid notes (b9 clashes)
export function tensions(chordSymbol, key = null, mode = "minor") {
  const ch = chord(chordSymbol), r = pcOf(ch.root), sc = key ? SCALES[mode].map((i) => (pcOf(key) + i) % 12) : null;
  const rel = (pc) => (pc - r + 12) % 12, isMinor = /^m(?!aj)/.test(ch.quality) || ch.quality === "dim" || ch.quality === "m7b5";
  const colour = [2, isMinor ? 5 : 6, isMinor ? 10 : 9].map((i) => (r + i) % 12), avoid = isMinor ? [(r + 8) % 12] : [(r + 5) % 12];
  const tag = (pc) => ch.pcs.includes(pc) ? "chord" : colour.includes(pc) ? "colour" : avoid.includes(pc) ? "avoid" : sc && sc.includes(pc) ? "passing" : "outside";
  return { chord: chordSymbol, chordTones: ch.pcs.map((p) => PC[p]), colourTones: colour.map((p) => PC[p]), avoid: avoid.map((p) => PC[p]), classify: (note) => tag(pcOf(note)), rel };
}
// check a melody (notes with their chord) and report how it lands: strong beats should be chord/colour tones, leaps resolved
export function checkMelody(events, key, mode = "minor") {
  const out = []; let prev = null;
  for (const e of events) { const t = tensions(e.chord, key, mode), cls = t.classify(e.note), m = midi(e.note), leap = prev != null ? m - prev : 0; out.push({ ...e, role: cls, leap, flag: e.strong && (cls === "avoid" || cls === "outside") ? "strong beat on a non-chord tone" : Math.abs(leap) > 7 ? "large leap: resolve by step" : null }); prev = m; }
  return out;
}

// emotion / genre templates (roman numerals in the given mode) with notes on what they do
export const TEMPLATES = {
  "uk-garage-soulful": { mode: "minor", bars: 4, chords: ["i9", "VI maj9", "iv9", "v7"], notes: "Am9 Fmaj9 Dm9 Em7: warm minor-9 loop; keep 9ths on top, bass on roots, swap v7 for V7b9 in the last bar to pull back to i." },
  "uk-garage-gospel-lift": { mode: "minor", bars: 4, chords: ["i9", "iv9", "bVII13", "III maj9"], notes: "minor to relative-major lift (Am9 Dm9 G13 Cmaj9): the III maj9 at the end feels like sunrise; good for a drop." },
  "house-disco": { mode: "minor", bars: 4, chords: ["i7", "iv7", "bVII7", "bVI maj7"], notes: "Am7 Dm7 G7 Fmaj7: disco/house staple; stab on the offbeats." },
  "garage-tension-release": { mode: "minor", bars: 4, chords: ["i9", "bVI maj9", "ii7b5", "V7b9"], notes: "Bm7b5 then E7b9 is the tension that makes the return to Am9 land; use before a drop." },
  "melancholy-pop": { mode: "major", bars: 4, chords: ["vi", "IV", "I", "V"], notes: "the Axis loop starting on vi: sad but hopeful." },
  "uplifting": { mode: "major", bars: 4, chords: ["I", "V", "vi", "IV"], notes: "classic lift; put the melody's top note on the vi." },
  "dark-2step": { mode: "minor", bars: 2, chords: ["i", "bII maj7"], notes: "Phrygian flavour: Am to Bbmaj7, sparse, let the bass carry it." },
  "jazzy-house": { mode: "major", bars: 4, chords: ["ii9", "V13", "I maj9", "vi9"], notes: "ii-V-I-vi with extensions; voice-lead the top note stepwise." },
};
export function template(nameKey, key) { const t = TEMPLATES[nameKey]; if (!t) throw new Error(`unknown template; one of ${Object.keys(TEMPLATES).join(", ")}`); return { ...t, key, symbols: t.chords.map((c) => { const [num, ext = ""] = c.split(" "); return roman(num, key, t.mode).replace(/m$/, (q) => (ext ? "" : q)) + (ext ? (num === num.toLowerCase() ? "m" : "") + ext : "") ; }) }; }
