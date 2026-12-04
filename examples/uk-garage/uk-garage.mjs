// "Night Bus" - a 16-bar UK Garage (2-step) loop, 132 BPM, A minor. Every event is placed by hand.
// Render: node <sound-maker>/scripts/render.mjs examples/uk-garage/uk-garage.mjs examples/uk-garage/out
//
// Form (bars):  1-4 groove in  |  5-8 sax hook  |  9-12 breakdown + chops + riser  |  13-16 drop, hook answer, turnaround to bar 1
// Groove: 2-step kick (beat 1 + the "and" of 3), snare+clap on 2 and 4, shuffled hats behind the beat, 58 % 16th swing,
// ghost taps and rimshots that change every bar, sub + FM bass mirroring the kick, 90s piano/FM-piano stabs, a tenor-sax
// hook standing in for the chopped-vocal line, sliced sax "chops" in the breakdown.
// Samples (VCSL, CC0). Real pitches measured with analyze.mjs: tenor sax and grand piano names sit one octave LOW,
// TX81Z FM piano names are REAL pitch, Clavisynth names sit two octaves low.

const BPM = 132, BEAT = 60 / BPM, S16 = BEAT / 4, BAR = 4 * BEAT, BARS = 16;
const SWING = 0.58; // 16th swing: every odd 16th lands at 58 % of its 8th instead of 50 % (~18 ms late)

// bar is 1-based, pos is the 16th-note slot 0..15 (fractions allowed), ms = extra hand offset
function at(bar, pos, ms = 0) {
  const whole = Math.floor(pos), frac = pos - whole;
  let t = (bar - 1) * BAR + (whole + frac) * S16;
  if (whole % 2 === 1) t += (SWING - 0.5) * 2 * S16;
  t += ms / 1000;
  return t < 0 ? t + BARS * BAR : t; // events nudged before bar 1 wrap to the loop end (seamless seam)
}
// one performance's fingerprint: a fixed, hash-keyed +-4 ms / +-0.8 dB per event (never dice - renders are identical)
function h(str) { let x = 2166136261; for (const c of str) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x; }
function feel(tag, bar, pos) { const a = h(`${tag}|${bar}|${pos}`); return { ms: ((a & 0xffff) / 0xffff - 0.5) * 8, db: (((a >>> 16) & 0xffff) / 0xffff - 0.5) * 1.6 }; }
// where each player sits against the grid (ms): bass tight and early, hats and chords lazy, sax laid back
const LAY = { kick: 0, snare: 3, clap: 9, hat: 6, shaker: 4, bass: -2, chord: 8, fm: 12, sax: 18, chop: 0, clav: 5 };

const NOTE_RE = /^([A-G])([#b]?)(-?\d)$/, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midi = (n) => { const m = NOTE_RE.exec(n); return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const name = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const tr = (n, semis) => name(midi(n) + semis);
const hzOf = (n) => 440 * 2 ** ((midi(n) - 69) / 12);
// nearest sample for an instrument whose samples are a map { realNote: key } (re-pitch stays within +-3 semitones)
function nearest(map, n) { const m = midi(n); let best = null; for (const k of Object.keys(map)) { const d = Math.abs(midi(k) - m); if (best == null || d < best[0]) best = [d, map[k]]; } return best[1]; }

// ---------- harmony: one chord per bar, cycling Am9 | Fmaj9 | Dm9 | Em7 (Em7 leads back into Am at the loop seam)
const CHORDS = [
  { name: "Am9", root: "A1", voicing: ["C4", "E4", "G4", "B4"], color: "E5" },
  { name: "Fmaj9", root: "F1", voicing: ["A3", "C4", "E4", "G4"], color: "C5" },
  { name: "Dm9", root: "D2", voicing: ["F3", "A3", "C4", "E4"], color: "A4" },
  { name: "Em7", root: "E1", voicing: ["B3", "D4", "E4", "G4"], color: "B4" },
];
const chordOf = (bar) => CHORDS[(bar - 1) % 4];

// ---------- sample maps (real pitch -> key in `samples`)
const PNO = { A2: "pno_A2", C3: "pno_C3", E3: "pno_E3", "A#3": "pno_As3", C4: "pno_C4", D4: "pno_D4", E4: "pno_E4", "G#4": "pno_Gs4", C5: "pno_C5", D5: "pno_D5", E5: "pno_E5" };
const FM = { C1: "fm_C1", E1: "fm_E1", "G#1": "fm_Gs1", C2: "fm_C2", E2: "fm_E2", "G#2": "fm_Gs2", C3: "fm_C3", E3: "fm_E3", "G#3": "fm_Gs3", C4: "fm_C4", E4: "fm_E4", "G#4": "fm_Gs4", C5: "fm_C5" };
const SAX = { "A#4": "sax_As4", C5: "sax_C5", D5: "sax_D5", E5: "sax_E5", "A#5": "sax_As5" };
const CLV = { C4: "clv_C4", E4: "clv_E4", "G#4": "clv_Gs4", C5: "clv_C5", E5: "clv_E5", "G#5": "clv_Gs5" };
const VIB = { A5: "vib_A5", C6: "vib_C6", E6: "vib_E6" };

// ---------- drums ----------
// kick: designed 55 Hz thump (drive so phones feel it) + the skin/beater of a real bass drum on top
function kick(m, bar, pos, g = 0) {
  const f = feel("kick", bar, pos), t = at(bar, pos, LAY.kick + f.ms * 0.5);
  m.thump({ t, hz: 54, db: -4 + g + f.db * 0.3, decay: 0.095, drop: 2.6, drive: 1.7 });
  m.play({ t, s: "kickSkin", db: -9 + g, len: 0.16, rel: 0.09, send: 0.03 });
}
// snare + clap stack on the backbeats; `g` shapes accents, `clap` can be dropped for a drier hit
function snare(m, bar, pos, g = 0, clap = true) {
  const f = feel("snare", bar, pos);
  m.play({ t: at(bar, pos, LAY.snare + f.ms), s: g > -2 ? "snareHard" : "snareMid", db: -4.5 + g + f.db, pan: 0.05, send: 0.3 });
  if (clap) m.play({ t: at(bar, pos, LAY.clap + f.ms), s: bar % 2 ? "clap1" : "clap2", db: -9 + g, pan: -0.12, send: 0.38 });
}
const ghost = (m, bar, pos, g = 0) => { const f = feel("ghost", bar, pos); m.play({ t: at(bar, pos, LAY.snare + 2 + f.ms), s: "snareTap", db: -17 + g + f.db, pan: 0.18, send: 0.25 }); };
const rim = (m, bar, pos, g = 0) => { const f = feel("rim", bar, pos); m.play({ t: at(bar, pos, LAY.snare + f.ms), s: "rim", db: -15 + g + f.db, pan: -0.25, send: 0.3 }); };
const hat = (m, bar, pos, g = 0) => { const f = feel("hat", bar, pos); m.play({ t: at(bar, pos, LAY.hat + f.ms), s: pos % 2 ? "hatC1" : "hatC2", db: -15 + g + f.db, pan: 0.3, send: 0.08, len: 0.3, rel: 0.1 }); };
const openHat = (m, bar, pos, g = 0, len = 0.2) => m.play({ t: at(bar, pos, LAY.hat + 1), s: "hatO", db: -17 + g, pan: 0.32, send: 0.12, len, rel: 0.08 });
const shaker = (m, bar, pos, g = 0) => { const f = feel("shk", bar, pos); m.play({ t: at(bar, pos, LAY.shaker + f.ms), s: pos % 2 ? "shkDown" : "shkUp", db: -24 + g + f.db * 0.5, pan: -0.35, send: 0.05 }); };

// drum bars: the pattern changes every bar so the loop never shows a repeating bar
// K = kick slots, S = snare slots, G = ghost taps, R = rimshots, H = closed hats, O = open hat slots, X = shaker slots
const DRUM = {
  a: { K: [0, 10], S: [4, 12], G: [], R: [7], H: [2, 6, 10, 14], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  b: { K: [0, 10], S: [4, 12], G: [11], R: [15], H: [2, 6, 7, 10, 14], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  c: { K: [0, 7, 10], S: [4, 12], G: [], R: [], H: [2, 6, 10, 13, 14], O: [6], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  d: { K: [0, 10, 15], S: [4, 12], G: [11, 14], R: [7], H: [2, 6, 10, 14, 15], O: [], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  fill: { K: [0, 10], S: [4, 12], G: [9, 11, 13, 14, 15], R: [7], H: [2, 6, 10, 14], O: [14], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  hatsOnly: { K: [], S: [], G: [], R: [7], H: [2, 6, 10, 14], O: [6, 14], X: [1, 3, 5, 7, 9, 11, 13, 15] },
  build: { K: [0, 10], S: [4, 12], G: [], R: [], H: [2, 6, 10, 14], O: [], X: [] },
};
function drums(m, bar, pat, g = 0) {
  const p = DRUM[pat];
  p.K.forEach((pos) => kick(m, bar, pos, g + (pos === 0 ? 0 : -1.5)));
  p.S.forEach((pos) => snare(m, bar, pos, g + (pos === 12 ? 0.5 : 0)));
  p.G.forEach((pos) => ghost(m, bar, pos, g));
  p.R.forEach((pos) => rim(m, bar, pos, g));
  p.H.forEach((pos) => hat(m, bar, pos, g + (pos % 4 === 2 ? 0 : -4)));
  p.O.forEach((pos) => openHat(m, bar, pos, g));
  p.X.forEach((pos) => shaker(m, bar, pos, g + (pos % 4 === 3 ? 2 : 0)));
}

// ---------- bass: sine sub (thump with a tiny drop = a plucked sub) + FM piano an octave up for harmonics ----------
function bassNote(m, bar, pos, note, len16, g = 0, sub = true) {
  const f = feel("bass", bar, pos), t = at(bar, pos, LAY.bass + f.ms * 0.5), len = len16 * S16 - 0.02;
  if (sub) m.thump({ t, hz: hzOf(note), db: -9.5 + g, decay: Math.min(0.45, len * 0.6), drop: 0.12, drive: 1.15 });
  const up = tr(note, 12);
  m.play({ t: t + 0.002, s: nearest(FM, up), note: up, db: -12.5 + g + f.db * 0.5, len, rel: 0.05, send: 0.02 });
}
// patterns: [pos, interval above the chord root (0 = root), length in 16ths, dB]
const BASS = {
  a: [[0, 0, 4, 0], [6, 12, 2, -3], [10, 0, 3, -0.5], [14, 7, 2, -4]],
  b: [[0, 0, 3, 0], [3, 12, 2, -3.5], [6, 0, 2, -2], [10, 0, 3, -0.5], [13, 10, 1, -5], [14, 12, 2, -3]],
  c: [[0, 0, 6, 0], [7, 0, 2, -2], [10, 0, 4, -0.5], [15, 12, 1, -5]],
  d: [[0, 0, 4, 0], [6, 12, 1, -4], [7, 10, 1, -4], [10, 0, 4, -0.5], [15, -2, 1, -3]],
  hold: [[0, 0, 16, 0]],
  pedal: [[0, 0, 8, 0], [8, 0, 8, -1]],
};
function bass(m, bar, pat, g = 0) {
  const root = chordOf(bar).root;
  BASS[pat].forEach(([pos, iv, len, db]) => bassNote(m, bar, pos, tr(root, iv), len, g + db));
}

// ---------- chords: grand piano stabs doubled by a quieter FM piano (the 90s garage keys), rolled 4-20 ms ----------
function stab(m, bar, pos, len16, g = 0, { fm = true, color = false } = {}) {
  const ch = chordOf(bar), f = feel("chord", bar, pos), t0 = at(bar, pos, LAY.chord + f.ms), len = len16 * S16 - 0.015;
  const notes = color ? [...ch.voicing, ch.color] : ch.voicing;
  notes.forEach((n, i) => {
    const roll = i * 0.005 + (i === notes.length - 1 ? 0.004 : 0);
    m.play({ t: t0 + roll, s: nearest(PNO, n), note: n, db: -10.5 + g + f.db - (i === 0 ? 0 : 1.5) + (i === notes.length - 1 ? 1 : 0), pan: -0.25 + (i / (notes.length - 1)) * 0.5, send: 0.3, len, rel: 0.18 });
    if (fm) m.play({ t: t0 + 0.004 + roll, s: nearest(FM, n), note: n, db: -18.5 + g + f.db, pan: 0.2 - (i / (notes.length - 1)) * 0.4, send: 0.25, len, rel: 0.12 });
  });
}
// comping rhythms: [pos, length in 16ths, dB, color?]
const COMP = {
  a: [[0, 1, -1], [6, 2, 0], [11, 3, -1.5]],
  b: [[3, 1, -2], [6, 2, 0], [10, 1, -2], [14, 2, -1, true]],
  c: [[2, 2, -1.5], [7, 1, -2.5], [12, 4, 0, true]],
  d: [[0, 6, 0, true], [10, 1, -2], [14, 2, -1]],
  pad: [[0, 16, -1, true]],
  push: [[0, 2, -1], [6, 1, -1.5], [10, 1, -1.5], [12, 1, -1], [14, 1, -0.5], [15, 1, 0]],
};
const comp = (m, bar, pat, g = 0, opts) => COMP[pat].forEach(([pos, len, db, color]) => stab(m, bar, pos, len, g + db, { color: !!color, ...opts }));

// ---------- sax hook (stands in for the chopped vocal line) ----------
// [bar offset, pos, note, length in 16ths, dB]; the landing notes are the loudest, passing notes 3 dB under
const HOOK_CALL = [[0, 2, "E5", 3, -1.5], [0, 6, "D5", 2, -3.5], [0, 8, "C5", 3, -2.5], [0, 12, "A4", 5, 0], [1, 2, "C5", 1, -4], [1, 4, "D5", 2, -3], [1, 6, "E5", 7, -0.5]];
const HOOK_ANSWER = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "E5", 3, -2.5], [0, 10, "D5", 2, -3.5], [0, 12, "C5", 3, -2], [1, 1, "B4", 1, -5], [1, 2, "A4", 6, 0], [1, 10, "C5", 2, -4], [1, 12, "B4", 3, -3]];
const HOOK_ANSWER2 = [[0, 2, "E5", 2, -2], [0, 4, "G5", 2, -1], [0, 6, "A5", 3, 0], [0, 10, "G5", 1, -4], [0, 11, "E5", 3, -2], [1, 1, "D5", 1, -5], [1, 2, "C5", 5, -1], [1, 9, "B4", 1, -5], [1, 10, "C5", 1, -4], [1, 12, "B4", 3, -2.5]];
function sax(m, bar, phrase, g = 0) {
  phrase.forEach(([b, pos, n, len16, db]) => {
    const f = feel("sax", bar + b, pos), t = at(bar + b, pos, LAY.sax + f.ms);
    m.play({ t, s: nearest(SAX, n), note: n, db: -8.5 + g + db + f.db * 0.5, pan: 0.12, send: 0.4, att: len16 >= 3 ? 0.035 : 0.012, len: len16 * S16 - 0.03, rel: len16 >= 3 ? 0.2 : 0.09 });
  });
}
// sliced sax "chops": hard-cut 100 ms slices in a stuttering rhythm, panned left/right alternately (the vocal-chop trick)
function chops(m, bar, slots, g = 0) {
  slots.forEach(([pos, n, db, len = 0.1], i) => {
    const f = feel("chop", bar, pos);
    m.play({ t: at(bar, pos, LAY.chop + f.ms * 0.3), s: nearest(SAX, n), note: n, db: -10 + g + db, pan: i % 2 ? 0.45 : -0.45, send: 0.45, att: 0.004, len, rel: 0.012 });
  });
}
// clavisynth pluck riff (section D): a counter-line an octave above the bass, short and dry
function clav(m, bar, g = 0) {
  const root = chordOf(bar).root;
  [[1, 12, -2], [3, 19, -3], [6, 12, -1], [9, 15, -3], [11, 12, -2], [14, 19, -3]].forEach(([pos, iv, db]) => {
    const n = tr(root, iv + 24), f = feel("clav", bar, pos);
    m.play({ t: at(bar, pos, LAY.clav + f.ms), s: nearest(CLV, n), note: n, db: -19 + g + db + f.db * 0.5, pan: -0.3, send: 0.2, len: 0.11, rel: 0.03 });
  });
}
function sparkle(m, bar) {
  const ch = chordOf(bar);
  [[0, ch.color, -1], [8, ch.voicing[3], -3]].forEach(([pos, n, db]) => {
    const up = tr(n, 12);
    m.play({ t: at(bar, pos, 10), s: nearest(VIB, up), note: up, db: -20 + db, pan: 0.4, send: 0.6, len: 1.5, rel: 0.6 });
  });
}

// ---------- the arrangement ----------
function nightBus(m) {
  // bars 1-4: groove in - drums + bass + stabs, the drums already changing every bar
  drums(m, 1, "a"); bass(m, 1, "a"); comp(m, 1, "a");
  drums(m, 2, "b"); bass(m, 2, "b"); comp(m, 2, "b");
  drums(m, 3, "c"); bass(m, 3, "a"); comp(m, 3, "c");
  drums(m, 4, "fill"); bass(m, 4, "d"); comp(m, 4, "d");

  // bars 5-8: the hook - sax call and answer over the same groove, hats a touch brighter
  drums(m, 5, "a", 0.5); bass(m, 5, "a"); comp(m, 5, "b", -1.5);
  drums(m, 6, "b", 0.5); bass(m, 6, "c"); comp(m, 6, "a", -1.5);
  sax(m, 5, HOOK_CALL);
  drums(m, 7, "c", 0.5); bass(m, 7, "b"); comp(m, 7, "c", -1.5);
  drums(m, 8, "d", 0.5); bass(m, 8, "d"); comp(m, 8, "b", -1.5);
  sax(m, 7, HOOK_ANSWER);

  // bars 9-10: breakdown - kick and sub drop out, hats keep the shuffle, long pad chords with a vibraphone sparkle
  drums(m, 9, "hatsOnly", 1); comp(m, 9, "pad", 4); sparkle(m, 9); bassNote(m, 9, 0, chordOf(9).root, 16, 0, false);
  drums(m, 10, "hatsOnly", 1); comp(m, 10, "pad", 4); sparkle(m, 10); bassNote(m, 10, 0, chordOf(10).root, 16, 0, false);
  // bars 11-12: chops + riser + snare build; bass returns as a pedal so the drop lands on a full sub
  drums(m, 11, "build", -0.5); bass(m, 11, "pedal", -1); comp(m, 11, "pad", 2);
  chops(m, 11, [[0, "A4", 0], [3, "C5", -2], [6, "E5", 0], [10, "D5", -1], [12, "C5", -2], [14, "E5", 0, 0.14]]);
  drums(m, 12, "build", -0.5); bass(m, 12, "pedal", -1); comp(m, 12, "push", 0.5, { fm: true });
  chops(m, 12, [[0, "E5", -1], [2, "D5", -2], [4, "E5", -1], [6, "G5", -0.5], [8, "A5", 0], [9, "G5", -3], [10, "A5", 0], [11, "B4", -4], [12, "C5", -1, 0.08], [13, "D5", -1, 0.08], [14, "E5", -0.5, 0.08], [15, "G5", 0, 0.08]]);
  for (let i = 0; i < 16; i++) ghost(m, 12, i, -4 + i * 0.9);
  m.riser({ t: at(11, 0), dur: at(13, 0) - at(11, 0), from: 500, to: 7000, db: -17, send: 0.5 });

  // bars 13-16: the drop - full groove, clav counter-line, sax answer variant; bar 16 (Em7) turns around into bar 1
  openHat(m, 13, 0, 2, 0.35);
  drums(m, 13, "a", 1); bass(m, 13, "a", 0.5); comp(m, 13, "a"); clav(m, 13);
  drums(m, 14, "c", 1); bass(m, 14, "b", 0.5); comp(m, 14, "b"); clav(m, 14);
  drums(m, 15, "b", 1); bass(m, 15, "a", 0.5); comp(m, 15, "c"); clav(m, 15);
  drums(m, 16, "d", 1); bass(m, 16, "d", 0.5); comp(m, 16, "d"); clav(m, 16);
  sax(m, 15, HOOK_ANSWER2, 0.5);
}

export default {
  prefix: "UKG_NightBus_",
  length: BARS * BAR,          // 16 bars = 29.09 s, seamless loop
  loop: true, loopTail: 4,
  reverb: { rt60: 0.9, wet: 0.28, bright: 6500, dark: 1800, darkTime: 0.3, predelay: 0.014 },
  master: { lufs: -12.5, ceiling: -1, treble: 0.5, trebleHz: 8000, highpass: 28 },
  samples: {
    // drums (untuned)
    kickSkin: ["BDrumNew_hit_v5_rr1_Sum", null], snareHard: ["Snare2_HitSN_v7_rr1_Mid", null], snareMid: ["Snare2_HitSN_v5_rr1_Mid", null],
    snareTap: ["Snare2_taps_v4_rr1_Mid", null], rim: ["Snare2_stick_v1_rr1_Mid", null], clap1: ["Clap_rr1", null], clap2: ["Clap_rr3", null],
    hatC1: ["HiHat_HitC_v1_rr1_Mid", null], hatC2: ["HiHat_HitC_v2_rr1_Mid", null], hatO: ["HiHat_HitO_rr1_Mid", null],
    shkUp: ["Mid_ShakerHighFaster_Up_rr1", null], shkDown: ["Mid_ShakerHighFaster_Down_rr2", null],
    // TX81Z FM piano: names are real pitch (measured)
    fm_C1: ["FMPiano_C1_vl2", "C1", 1], fm_E1: ["FMPiano_E1_vl2", "E1", 1], fm_Gs1: ["FMPiano_G#1_vl2", "G#1", -1],
    fm_C2: ["FMPiano_C2_vl2", "C2", 0], fm_E2: ["FMPiano_E2_vl2", "E2", 1], fm_Gs2: ["FMPiano_G#2_vl2", "G#2", 1],
    fm_C3: ["FMPiano_C3_vl2", "C3", 0], fm_E3: ["FMPiano_E3_vl2", "E3", 1], fm_Gs3: ["FMPiano_G#3_vl2", "G#3", 1],
    fm_C4: ["FMPiano_C4_vl2", "C4", 4], fm_E4: ["FMPiano_E4_vl2", "E4", -5], fm_Gs4: ["FMPiano_G#4_vl2", "G#4", -6], fm_C5: ["FMPiano_C5_vl2", "C5", -5],
    // Kawai grand, loud layer: names one octave low (measured)
    pno_A2: ["GPiano_sus_A1_v3_rr1_Player", "A2", 1], pno_C3: ["GPiano_sus_C2_v3_rr1_Player", "C3", 9], pno_E3: ["GPiano_sus_E2_v3_rr1_Player", "E3", 1],
    pno_As3: ["GPiano_sus_A#2_v3_rr1_Player", "A#3", -1], pno_C4: ["GPiano_sus_C3_v3_rr1_Player", "C4", 4], pno_D4: ["GPiano_sus_D3_v3_rr1_Player", "D4", -6],
    pno_E4: ["GPiano_sus_E3_v3_rr1_Player", "E4", -5], pno_Gs4: ["GPiano_sus_G#3_v3_rr1_Player", "G#4", -6], pno_C5: ["GPiano_sus_C4_v3_rr1_Player", "C5", -5],
    pno_D5: ["GPiano_sus_D4_v3_rr1_Player", "D5", -6], pno_E5: ["GPiano_sus_E4_v3_rr1_Player", "E5", -5],
    // tenor sax, non-vibrato, loud layer: names one octave low (measured by spectral peaks)
    sax_As4: ["BrettTenor_NV_Main_A#3_vl3_rr1", "A#4", -1], sax_C5: ["BrettTenor_NV_Main_C4_vl3_rr1", "C5", -1], sax_D5: ["BrettTenor_NV_Main_D4_vl3_rr1", "D5", -6],
    sax_E5: ["BrettTenor_NV_Main_E4_vl3_rr1", "E5", -3], sax_As5: ["BrettTenor_NV_Main_A#4_vl3_rr1", "A#5", -1],
    // TX81Z clavisynth: names two octaves low (measured)
    clv_C4: ["Clavisynth_C2_vl3", "C4", 2], clv_E4: ["Clavisynth_E2_vl3", "E4", 7], clv_Gs4: ["Clavisynth_G#2_vl3", "G#4", 9],
    clv_C5: ["Clavisynth_C3_vl3", "C5", 2], clv_E5: ["Clavisynth_E3_vl3", "E5", -5], clv_Gs5: ["Clavisynth_G#3_vl3", "G#5", -6],
    // vibraphone soft: names one octave low (measured)
    vib_A5: ["Vibes_soft_A4_v1_rr1_Main", "A5", -14], vib_C6: ["Vibes_soft_C5_v1_rr1_Main", "C6", -5], vib_E6: ["Vibes_soft_E5_v1_rr1_Main", "E6", 19],
  },
  variants: { "night-bus": nightBus },
};
