// Contribution curves: how loud each track of a project is over time on its own (K-weighted, sliding window), so a
// build-up can be checked for bumps and sags layer by layer. Renders each track solo at the project's settings.
//   import { contributionCurves } from "./contrib.mjs";  contributionCurves(project, { from, to, step, window })
import { createMix, mixdown, biquad, SR, LIBS } from "./engine.mjs";
import { compile, sampleMap, timing, DEFAULTS } from "./score.mjs";
import { registry } from "./vst.mjs";

function curveOf(L, R, n, { from, to, step, window }) {
  const f1l = biquad("highshelf", 1681, 4, 0.707), f1r = biquad("highshelf", 1681, 4, 0.707), f2l = biquad("highpass", 38, 0, 0.5), f2r = biquad("highpass", 38, 0, 0.5);
  const K = new Float64Array(n); for (let i = 0; i < n; i++) { const l = f2l(f1l(L[i])), r = f2r(f1r(R[i])); K[i] = l * l + r * r; }
  const W = Math.round(window * SR), out = [];
  for (let t = from; t <= to + 1e-9; t += step) { const c = Math.round(t * SR); let s = 0; for (let i = Math.max(0, c - W / 2); i < Math.min(n, c + W / 2); i++) s += K[i]; out.push([+t.toFixed(3), -0.691 + 10 * Math.log10(s / W + 1e-15)]); }
  return out;
}
// returns { total: [[t, lufs]], tracks: { id: [[t, lufs]] } } with all levels on one scale (no normalising, gainDb applied)
export function contributionCurves(p, { from = 0, to = null, step = 0.05, window = 0.3, gainDb = 0 } = {}) {
  const T = timing(p), end = to ?? T.length, dirs = [...Object.values(LIBS), ...registry().local.map((l) => l.root)], g = 10 ** (gainDb / 20);
  const render = (tracks) => {
    const q = { ...p, tracks, normalize: false }, mix = createMix({ seconds: T.length + 0.5, dirs, samples: sampleMap(q), bpm: T.bpm });
    compile(q, mix);
    const [L, R] = mixdown(mix, { reverb: { ...DEFAULTS.reverb, ...q.reverb }, hall: q.hall ?? null, delay: q.delay ?? null, glue: null, mixer: q.mix ?? {}, length: T.length, fade: 0.01, loop: false, stepsPerBar: T.spb, normalize: false });
    for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
    return curveOf(L, R, L.length, { from, to: end, step, window });
  };
  const out = { total: render(p.tracks), tracks: {} };
  for (const t of p.tracks) out.tracks[t.id] = render([t]);
  return out;
}
