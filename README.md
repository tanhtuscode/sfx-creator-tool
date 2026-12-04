# SoundToolCreator

An agent-first DAW. An AI agent (Claude Code or any MCP client) composes with real recorded instruments and synthesized
drum-machine / bass / organ voices, note by note, with per-note dynamics and micro-timing, mixes with per-track effects,
renders offline, and gets back what it needs instead of ears: loudness, per-bar balance, onsets on the grid, a loop-seam
check and the waveform + spectrogram image. A browser editor shows the same project to a human.

```
engine/      offline sampler + synths + FX + mastering (Node, ffmpeg)         engine/render.mjs <project.json|score.mjs> [outDir]
mcp/         MCP server (stdio) with composition + perception tools           node mcp/server.mjs
ui/          browser editor (arrangement, piano roll, mixer, render view)     node ui/server.mjs  -> http://localhost:4321
projects/    project files (*.json) and the scripts that build them; renders go to projects/out and deliverables/
examples/    the first UK garage loop as a sound-maker score (uk-garage.mjs)
research/    research notes on agent music tools and mixing
test/        smoke test for the MCP server, synth demo
.claude/     Claude Code skills (sound-maker, music-theory) that work with this repo
```

## Quick start

Requirements: Node 20+ and ffmpeg on PATH. Optional for plugin instruments: Python 3.10+ (see [PLUGINS.md](PLUGINS.md)).

```bash
git clone https://github.com/tanhtuscode/sfx-creator-tool.git
cd sfx-creator-tool
npm install
npm test                                           # MCP smoke test
node engine/render.mjs projects/night-bus-v2.json  # render a full loop to projects/out
npm run ui                                         # editor at http://localhost:4321
```

Samples come from the CC0 libraries VCSL and VSCO 2 CE and are fetched per file into `~/.cache/sound-maker/samples` on
first use (set `SOUND_MAKER_CACHE` to move it), so the first render needs an internet connection.

## Connect the MCP server

```bash
claude mcp add sound-tool -- node /absolute/path/to/sfx-creator-tool/mcp/server.mjs
```

Tools: `guide` (read first), `project_new/get/set/list`, `instrument_set/remove`, `track_set/remove`, `notes_add/remove/list`,
`render`, `analyze_audio`, `library_browse/fetch/cached`, `sample_measure`, `tunings_get`, `ui_info`.

## Project format (the shared score)

One JSON file is the single source of truth for the agent, the renderer and the editor. Every note carries `db`, `ms`,
`pan`, `send`; every instrument has a `lag` (where that player sits against the grid); every track has an `fx` chain.

```jsonc
{ "name": "Night Bus v2", "bpm": 132, "bars": 16, "swing": 0.58, "key": "A minor", "loop": true,
  "feel": { "ms": 4, "db": 0.8 },                       // fixed, hash-keyed performance fingerprint (never random)
  "reverb": { "rt60": 1.0, "wet": 0.22 }, "delay": { "steps": 3, "feedback": 0.38, "db": -13, "pingpong": true },
  "glue": { "threshold": -17, "ratio": 2.5 }, "master": { "lufs": -12.5, "ceiling": -1 },
  "instruments": {
    "d909":  { "type": "drums", "sounds": { "kick": { "kind": "kick", "tune": 1.3, "decay": 0.17 }, "clap": { "kind": "clap" } } },
    "reese": { "type": "reese", "detune": 16, "cutoff": 700, "cutoffEnd": 260, "sub": -10, "subOct": -1 },
    "organ": { "type": "organ", "drawbars": [8,6,8,7,0,4,0,0,2], "click": 0.3 },
    "vox":   { "type": "vowel", "vowel": "ah" },
    "piano": { "type": "sampler", "lag": 10, "samples": { "C4": { "file": "GPiano_sus_C3_v3_rr1_Player", "root": "C4", "cents": 4 } } },
    "guitar": { "type": "vst", "plugin": "C:/Program Files/Common Files/VST3/Ample Guitar M Lite.vst3" }
  },
  "tracks": [
    { "id": "bass", "instrument": "reese", "fx": { "lp": 1000, "duck": { "source": "kick", "db": 7, "release": 0.17 } },
      "notes": [ { "bar": 1, "step": 0, "note": "A2", "len": 3, "db": 0 }, { "bar": 1, "step": 6, "note": "A3", "len": 1, "db": -5, "ms": -2 } ] }
  ],
  "sections": [ { "name": "intro", "bar": 1, "bars": 4 } ] }
```

Instrument types: `sampler` (recorded pitched samples keyed by measured root), `kit` (recorded drum hits), `drums`
(synthesized 909/808-style kick, snare, clap, hatC, hatO, rim, maracas, shaker, tom, cowbell), `reese`, `organ`, `vowel`,
`sub`, `kick`, `riser`, `bubble`, `vst` (any VST3 instrument via pedalboard).
Track FX, in order: `hp`, `lp`/`auto` (cutoff automation), `drive`, `duck` (sidechain from another track's note onsets),
`haas`, `width`, `gain`; `delay` is a send to the tempo-synced ping-pong delay.

## Mixer

Each track has a channel strip and a place in the mix:

- `role` + project `mix.auto`: the track is set to its role's loudness (kick 0, lead -1, snare -1.5, bass -2, keys -6,
  chords -7, layer -9, hats/perc -11, strings -12, pad -13, fx -14, texture -15 LU), measured with gated K-weighted
  loudness, so raw sample or plugin levels no longer decide the balance. `trim` adjusts on top.
- `depth` 0..1: front (dry, bright, loud) to back (high shelf cut, low trim, quieter, more hall).
- `fx`: hp, `eq` bands (bell, shelves, filters), lp and lp automation, `comp` (parallel capable), drive, sidechain `duck`,
  haas, width, gain; post-fader sends to a short room (`reverb`), a long dark `hall`, and a tempo `delay`.
- Every render prints a mix map: each track's level against the loudest, depth, reverb amount, main band, which tracks
  own each band, glue reduction, and flags for flat balance, loud supporting parts, masking, crowded sub and no depth.
  The editor shows the same map under the waveform.

`projects/build-mix-demo.mjs` builds a before/after pair on the v3 arrangement to hear the difference.

## Render and read the result

```bash
node engine/render.mjs projects/night-bus-v2.json
```

The renderer prints integrated LUFS, true peak, a loop-seam verdict and warnings; the MCP `render` tool returns the full
per-bar table (level, spectral centroid, sub/bass/lowMid/mid/high/air balance), onsets with their offset from the swung
grid, bus peaks, glue gain reduction, and the preview image. Compare against a reference with `analyze_audio`.

## Plugins, SFZ instruments and your own samples

See [PLUGINS.md](PLUGINS.md): the hosts (pedalboard, DawDreamer, sfizz), the free instruments the registry knows (Dexed,
Surge XT, sfizz, Ample Guitar M Lite II, Ample Bass P Lite II, Cloudrum, Odin 2) and where to download them, the first
load test, SFZ instruments built from the CC0 repos (`library_sfz build`), and registering your own sample folders in
`engine/libraries.local.json`.

In short: install Python 3.10+ with `python -m pip install pedalboard mido numpy`, install the plugin, then define
`{ "type": "vst", "plugin": "<registry id or path to .vst3>" }` and write notes as for any instrument.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

The code is released under the [MIT licence](LICENSE).

Third-party material is not bundled and keeps its own licence: VSCO 2 CE and VCSL samples are CC0 (downloaded at run
time); Dexed, Surge XT and Odin 2 are GPL-3.0, sfizz is BSD-2-Clause and the Ample Sound Lite instruments are freeware,
all installed separately by you. Check the licence of any sample folder you register before shipping what you render
from it.
