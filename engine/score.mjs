// Project format -> mix events. The project is the single source of truth shared by the editor, the renderer and
// the MCP server. It is an *expressive* score: every note carries its own level (dB), timing nudge (ms), pan and send,
// each instrument has a fixed "lag" against the grid, and each track owns an FX chain (filters, drive, sidechain duck,
// width, delay send), so an agent can write a performance and a mix, not just MIDI.
//
// {
//   name, bpm, bars, stepsPerBar (16), swing (0.5 = straight, 0.58 = typical UK garage shuffle on odd 16ths),
//   loop (bool), loopTail (s), fade (s), key (text), notes (free text for humans/agents),
//   feel: { ms: 4, db: 0.8 }            hash-keyed fingerprint: fixed +-ms / +-dB per event (never random; renders are identical)
//   reverb: { rt60, wet, bright, dark, darkTime, predelay }
//   delay:  { steps: 3, feedback: 0.4, db: -12, lp: 3500, hp: 250, pingpong: true, send: 0.3 }   (tempo-synced; tracks feed it with fx.delay)
//   glue:   { threshold: -14, ratio: 3, attack: 0.01, release: 0.15, knee: 6 }                    (master bus compressor)
//   master: { lufs, ceiling, treble, trebleHz, bass, bassHz, highpass, lowpass, ogg }
//   instruments: { id: Instrument }    see TYPES below
//   tracks: [ { id, name, instrument, gain, pan, send, mute, solo, lag, color, fx: FX, notes: [Note] } ]
//   sections: [ { name, bar, bars } ]
// }
// Note: { bar (1-based), step (0..stepsPerBar-1, fractions ok), note ("C4" or a kit sound name), len (steps, optional),
//         db, ms, pan, send, att, rel, from, to, hz, vowel, tune, decay }
// Note extras: offset (s, start partway into the sample), trim:false (keep a sample's slow swell from its first sample)
// FX:   { vol: [{ t | bar+step, db }] (volume automation: crescendos, swells, fades),
//         hp, eq: [{ type: bell|lowshelf|highshelf|highpass|lowpass, f, g, q }], lp, res, auto: [{ bar, step, hz }] (low-pass automation),
//         comp: { threshold (dB below the track peak), ratio, attack, release, makeup, mix }, drive (>1), duck: { source: trackId, db,
//         attack, hold, release }, haas (ms), width (0..2), gain (dB), delay (0..1 send), hall (0..1 send) }
// Track mix fields: role (kick bass sub snare clap drums lead vocal keys chords arp layer perc hats strings pad texture fx),
//   depth (0 front .. 1 back), trim (dB on top of the role level when project mix.auto is on)
// Project: mix: { auto: true, anchorLufs: -20, targets: { role: LU } }, hall: { rt60, wet, bright, dark, predelay, hp }
//
// Instrument TYPES
//   sampler: { type:"sampler", samples: { "C4": { file, root, cents } ... }, lag, gain, pan, send, rel, att, maxShift, trim }
//   kit:     { type:"kit", sounds: { kick: { file, db, pan, send, len, rel }, ... }, lag, gain, pan, send }        recorded drums
//   drums:   { type:"drums", sounds: { kick: { kind:"kick", tune, decay, tone, db, pan, send }, ... }, lag, gain }  synthesized 909/808 voices
//            kinds: kick snare clap hatC hatO rim maracas shaker tom cowbell
//   reese:   { type:"reese", detune, cutoff, cutoffEnd, res, drive, sub, voices, att, rel, lag, gain, pan, send }    detuned-saw bass
//   organ:   { type:"organ", drawbars:[9 x 0-8], click, vibrato, rate, att, rel, lag, gain, pan, send }              drawbar organ stabs
//   vowel:   { type:"vowel", vowel:"ah|oo|eh|ee|oh|uh", res, bright, att, rel, lag, gain, pan, send }               formant "vocal" stab
//   sub:     { type:"sub", drop, drive, decay | decayPerLen, lag, gain }                                             designed sine bass
//   kick:    { type:"kick", hz, drop, drive, decay, lag, gain }                                                      designed thump kick
//   riser:   { type:"riser", from, to, lag, gain, send }    bubble: { type:"bubble", glide, decay }

import { midi, hz } from "./engine.mjs";

export const DEFAULTS = {
  bpm: 120, bars: 8, stepsPerBar: 16, swing: 0.5, loop: true, loopTail: 4, fade: 0.5,
  feel: { ms: 4, db: 0.8 },
  reverb: { rt60: 0.9, wet: 0.28, bright: 6500, dark: 1800, darkTime: 0.3, predelay: 0.014 },
  master: { lufs: -14, ceiling: -1, treble: 0, trebleHz: 6000, highpass: 30, ogg: 7 },
};

export function newProject({ name = "Untitled", bpm = 120, bars = 8, swing = 0.5, key = "", loop = true } = {}) {
  return { version: 2, name, bpm, bars, stepsPerBar: 16, swing, key, loop, loopTail: 4, fade: 0.5, notes: "",
    feel: { ...DEFAULTS.feel }, reverb: { ...DEFAULTS.reverb }, master: { ...DEFAULTS.master }, delay: null, glue: null, instruments: {}, tracks: [], sections: [] };
}

// `seconds` overrides the bar-based length (SFX, stings); notes may then be placed with t (s) and dur (s) instead of bar/step/len
export const timing = (p) => {
  const bpm = p.bpm ?? DEFAULTS.bpm, spb = p.stepsPerBar ?? 16, beat = 60 / bpm, bar = 4 * beat, step = bar / spb;
  return { bpm, spb, beat, bar, step, length: p.seconds ?? (p.bars ?? DEFAULTS.bars) * bar };
};

// bar (1-based) + step -> seconds, with swing on odd steps and a wrap for events nudged before the loop start
export function stepTime(p, bar, step, ms = 0) {
  const T = timing(p), swing = p.swing ?? 0.5, whole = Math.floor(step), frac = step - whole;
  let t = (bar - 1) * T.bar + (whole + frac) * T.step;
  if (whole % 2 === 1) t += (swing - 0.5) * 2 * T.step;
  t += ms / 1000;
  return p.loop !== false && t < 0 ? t + T.length : Math.max(0, t);
}

function fnv(str) { let x = 2166136261; for (const c of str) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x; }
export function feelOf(p, key) {
  const f = p.feel ?? DEFAULTS.feel, a = fnv(key);
  return { ms: ((a & 0xffff) / 0xffff - 0.5) * 2 * (f.ms ?? 0), db: (((a >>> 16) & 0xffff) / 0xffff - 0.5) * 2 * (f.db ?? 0) };
}

export function nearestSample(samples, note) {
  const m = midi(note); let best = null;
  for (const k of Object.keys(samples)) { const d = Math.abs(midi(k) - m); if (!best || d < best[1]) best = [k, d]; }
  return best;
}

export function sampleMap(p) {
  const map = {};
  for (const [id, ins] of Object.entries(p.instruments ?? {})) {
    if (ins.type === "sampler") for (const [k, s] of Object.entries(ins.samples ?? {})) map[`${id}:${k}`] = [s.file, s.root ?? k, s.cents ?? 0];
    if (ins.type === "kit") for (const [k, s] of Object.entries(ins.sounds ?? {})) map[`${id}:${k}`] = [s.file, null, 0];
  }
  return map;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (o, keys) => { const r = {}; for (const k of keys) if (o?.[k] !== undefined) r[k] = o[k]; return r; };

// place every note of every audible track into the mix (one bus per track); returns warnings
export function compile(p, mix) {
  const T = timing(p), warnings = [], anySolo = (p.tracks ?? []).some((t) => t.solo);
  let count = 0;
  for (const tr of p.tracks ?? []) {
    if (tr.mute || (anySolo && !tr.solo)) continue;
    const ins = p.instruments?.[tr.instrument];
    if (!ins) { warnings.push(`track "${tr.id}": instrument "${tr.instrument}" not found`); continue; }
    const fx = { ...(tr.fx ?? {}), role: tr.role ?? tr.fx?.role ?? null, trim: tr.trim ?? tr.fx?.trim ?? 0, depth: tr.depth ?? tr.fx?.depth ?? 0 };
    if (fx.auto) fx.auto = fx.auto.map((a) => [stepTime(p, a.bar, a.step ?? 0), a.hz]);
    if (fx.vol) fx.vol = fx.vol.map((a) => (Array.isArray(a) ? a : [a.t ?? stepTime(p, a.bar, a.step ?? 0), a.db]));
    mix.bus(tr.id, fx);
    for (const n of tr.notes ?? []) {
      const f = feelOf(p, `${tr.id}|${n.bar ?? n.t}|${n.step}|${n.note}`), nudge = (ins.lag ?? 0) + (tr.lag ?? 0) + (n.ms ?? 0) + f.ms;
      const t = n.t != null ? Math.max(0, n.t + nudge / 1000) : stepTime(p, n.bar, n.step, nudge);
      mix.trigger(tr.id, t);
      const g = (ins.gain ?? 0) + (tr.gain ?? 0) + (n.db ?? 0) + f.db;
      const pan = clamp((ins.pan ?? 0) + (tr.pan ?? 0) + (n.pan ?? 0), -1, 1);
      const send = n.send ?? tr.send ?? ins.send ?? 0.25;
      const lenS = n.dur != null ? n.dur : n.len != null ? n.len * T.step - 0.01 : null;
      const tag = n.t != null ? `${tr.id}@${n.t}s` : `${tr.id}@${n.bar}:${n.step}`, base = { t, db: g, pan, send, bus: tr.id, tag };
      try {
        switch (ins.type) {
          case "sampler": {
            const best = nearestSample(ins.samples ?? {}, n.note);
            if (!best) { warnings.push(`${tag}: instrument "${tr.instrument}" has no samples`); break; }
            if (best[1] > (ins.maxShift ?? 3)) warnings.push(`${tag}: ${n.note} is ${best[1]} semitones from the nearest sample ${best[0]} of "${tr.instrument}" (fetch a closer sample)`);
            mix.play({ ...base, s: `${tr.instrument}:${best[0]}`, note: n.note, att: n.att ?? ins.att ?? 0, len: lenS, rel: n.rel ?? ins.rel ?? 0.08, trim: ins.trim !== false, offset: n.offset ?? 0 });
            break;
          }
          case "kit": {
            const snd = ins.sounds?.[n.note];
            if (!snd) { warnings.push(`${tag}: kit "${tr.instrument}" has no sound "${n.note}"`); break; }
            mix.play({ ...base, s: `${tr.instrument}:${n.note}`, db: g + (snd.db ?? 0), pan: clamp(pan + (snd.pan ?? 0), -1, 1), send: n.send ?? snd.send ?? send, att: n.att ?? 0, len: lenS ?? snd.len ?? null, rel: n.rel ?? snd.rel ?? 0.05, trim: (n.trim ?? snd.trim) !== false, offset: n.offset ?? snd.offset ?? 0 });
            break;
          }
          case "drums": {
            const snd = ins.sounds?.[n.note] ?? { kind: n.note };
            mix.drum({ ...base, kind: snd.kind ?? n.note, db: g + (snd.db ?? 0), pan: clamp(pan + (snd.pan ?? 0), -1, 1), send: n.send ?? snd.send ?? send, tune: n.tune ?? snd.tune ?? 1, decay: n.decay ?? snd.decay ?? null, tone: n.tone ?? snd.tone ?? 0.5 });
            break;
          }
          case "reese":
            mix.reese({ ...base, note: n.note, len: lenS ?? 0.4, ...pick(ins, ["detune", "cutoff", "cutoffEnd", "res", "drive", "sub", "subOct", "voices", "att", "rel"]), ...pick(n, ["att", "rel", "cutoff", "cutoffEnd"]) });
            break;
          case "organ":
            mix.organ({ ...base, note: n.note, len: lenS ?? 0.25, ...pick(ins, ["drawbars", "click", "vibrato", "rate", "att", "rel"]), ...pick(n, ["att", "rel"]) });
            break;
          case "blip": {
            // note: a pitch sets f0 (f1 = f0 * sweep); explicit f0/f1 on the note or instrument win
            const K = ["wave", "f0", "f1", "curve", "attack", "hold", "decay", "duty", "dutyEnd", "vibDepth", "vibRate", "arp", "filter", "hp", "bits", "decimate", "drive", "repeat", "total", "seed"];
            const o = { ...pick(ins, K), ...pick(n, K) };
            if (o.f0 == null && /^[A-G]/.test(n.note ?? "")) { o.f0 = hz(n.note); if (o.f1 == null && (n.sweep ?? ins.sweep) != null) o.f1 = o.f0 * (n.sweep ?? ins.sweep); }
            mix.blip({ ...base, ...o });
            break;
          }
          case "juno":
            mix.juno({ ...base, note: n.note, len: lenS ?? 0.4, ...pick(ins, ["saw", "pulse", "pwm", "pwmLfo", "sub", "noise", "hpf", "cutoff", "res", "filterEnv", "keyTrack", "attack", "decay", "sustain", "release", "lfoRate", "lfoDelay", "dcoLfo", "chorus", "octave", "detune", "drive"]), ...pick(n, ["cutoff", "detune"]), db: g + (n.vel != null ? (n.vel - 100) / 6 : 0) });
            break;
          case "vowel":
            mix.vowel({ ...base, note: n.note, len: lenS ?? 0.2, ...pick(ins, ["vowel", "res", "bright", "att", "rel", "glide"]), ...pick(n, ["vowel", "att", "rel", "glide"]) });
            break;
          case "sub": {
            const decay = n.len != null ? Math.min(ins.maxDecay ?? 0.45, (n.len * T.step) * (ins.decayPerLen ?? 0.6)) : ins.decay ?? 0.3;
            mix.thump({ ...base, hz: hz(n.note), decay, drop: ins.drop ?? 0.12, drive: ins.drive ?? 1.15 });
            break;
          }
          case "kick":
            mix.thump({ ...base, hz: n.hz ?? ins.hz ?? 54, decay: ins.decay ?? 0.095, drop: ins.drop ?? 2.6, drive: ins.drive ?? 1.7 });
            break;
          case "riser":
            mix.riser({ ...base, dur: (n.len ?? 8) * T.step, from: n.from ?? ins.from ?? 500, to: n.to ?? ins.to ?? 7000 });
            break;
          case "bubble":
            mix.bubble({ ...base, note: n.note, glide: ins.glide ?? 0.045, decay: ins.decay ?? 0.07 });
            break;
          case "vst": case "sfz": // collected here, rendered by the plugin host / sfizz after compile (see render.mjs)
            (mix.vstNotes ??= {})[tr.id] ??= { ins, track: tr, notes: [] };
            mix.vstNotes[tr.id].notes.push({ t, note: n.note, len: lenS ?? 0.3, vel: n.vel ?? Math.round(clamp(100 + g * 4, 1, 127)), ch: n.ch ?? 0, cc: n.cc, pan, send, db: 0 });
            break;
          default: warnings.push(`${tag}: unknown instrument type "${ins.type}"`);
        }
        count++;
      } catch (e) { warnings.push(`${tag}: ${e.message}`); }
    }
  }
  return { count, warnings };
}

export function summary(p) {
  const T = timing(p);
  const tracks = (p.tracks ?? []).map((t) => {
    const n = t.notes ?? [], bars = n.length ? [Math.min(...n.map((x) => x.bar)), Math.max(...n.map((x) => x.bar))] : null;
    return { id: t.id, name: t.name ?? t.id, instrument: t.instrument, notes: n.length, bars, role: t.role ?? null, depth: t.depth ?? 0, trim: t.trim ?? 0, gain: t.gain ?? 0, pan: t.pan ?? 0, send: t.send ?? null, mute: !!t.mute, solo: !!t.solo, fx: t.fx ?? null };
  });
  const instruments = Object.fromEntries(Object.entries(p.instruments ?? {}).map(([id, i]) => [id, { type: i.type, lag: i.lag ?? 0,
    samples: i.type === "sampler" ? Object.keys(i.samples ?? {}) : undefined, sounds: i.type === "kit" || i.type === "drums" ? Object.keys(i.sounds ?? {}) : undefined }]));
  return { name: p.name, key: p.key, bpm: T.bpm, bars: p.bars, stepsPerBar: T.spb, swing: p.swing ?? 0.5, seconds: +T.length.toFixed(3), loop: p.loop !== false,
    sections: p.sections ?? [], instruments, tracks, mix: p.mix ?? null, master: p.master, reverb: p.reverb, hall: p.hall ?? null, delay: p.delay ?? null, glue: p.glue ?? null, feel: p.feel, notes: p.notes ?? "" };
}
