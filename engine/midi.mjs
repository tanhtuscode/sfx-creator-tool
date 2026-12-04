// Minimal Standard MIDI File (type 0) writer: notes with absolute seconds -> .mid (for sfizz_render and other CLI hosts)
import { writeFileSync } from "node:fs";
import { midi as toMidi } from "./engine.mjs";

const vlq = (n) => { const b = [n & 0x7f]; n >>= 7; while (n > 0) { b.unshift((n & 0x7f) | 0x80); n >>= 7; } return b; };
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

// notes: [{ t (s), note ("C4"|midi), len (s), vel (1-127), ch (0-15), cc: [[number, value]] }], bpm fixed at 120 so 1 tick = 1/960 beat
export function writeMidi(path, notes, { ppq = 960, bpm = 120 } = {}) {
  const tick = (sec) => Math.round((sec * bpm * ppq) / 60);
  const ev = [];
  for (const n of notes) {
    const m = toMidi(n.note), ch = n.ch ?? 0, vel = Math.max(1, Math.min(127, Math.round(n.vel ?? 100)));
    for (const [cc, v] of n.cc ?? []) ev.push([tick(n.t) - 1, [0xb0 | ch, cc & 127, v & 127]]);
    ev.push([tick(n.t), [0x90 | ch, m, vel]]);
    ev.push([tick(n.t + Math.max(0.01, n.len ?? 0.25)), [0x80 | ch, m, 0]]);
  }
  ev.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0));
  const trk = [0, 0xff, 0x51, 3, ...u32(Math.round(60000000 / bpm)).slice(1)];
  let last = 0;
  for (const [t, bytes] of ev) { trk.push(...vlq(Math.max(0, t - last)), ...bytes); last = Math.max(last, t); }
  trk.push(0, 0xff, 0x2f, 0);
  const buf = Buffer.from([...Buffer.from("MThd"), ...u32(6), 0, 0, 0, 1, (ppq >> 8) & 255, ppq & 255, ...Buffer.from("MTrk"), ...u32(trk.length), ...trk]);
  writeFileSync(path, buf);
  return path;
}
