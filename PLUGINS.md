# Plugins, SFZ instruments and your own samples

Everything here is optional. The core engine needs only Node and ffmpeg and plays the CC0 sample libraries plus its own
synthesized voices. Plugins add more instruments through an external host.

## Hosts

| host | plays | install |
|---|---|---|
| [pedalboard](https://github.com/spotify/pedalboard) (Python) | VST3 / AU | `python -m pip install pedalboard mido numpy` |
| [DawDreamer](https://github.com/DBraun/DawDreamer) (Python) | VST2 `.dll` and VST3 | `python -m pip install dawdreamer` |
| [sfizz](https://github.com/sfztools/sfizz) `sfizz_render` (CLI) | `.sfz` instruments | download a release and put it in `plugins/sfizz/` |

The engine looks for Python as `STC_PYTHON`, then `python3`, `python` and `py` on PATH. Set `STC_PYTHON` to the full path
of the interpreter that has pedalboard / DawDreamer installed if it is not the first one on PATH.

## Instruments the registry knows

`engine/libraries.json` lists these with their default paths. The `plugins/` folder is gitignored: download each plugin
yourself from its official source and put it where the path says, or point the path somewhere else in
`engine/libraries.local.json`.

| id | what | licence | where to get it | default path |
|---|---|---|---|---|
| `dexed` | DX7 FM synth (electric pianos, basses, bells) | GPL-3.0 | [GitHub releases](https://github.com/asb2m10/dexed/releases) | `plugins/Dexed.vst3/Contents/x86_64-win/Dexed.vst3` |
| `surge-xt` | hybrid synth with 3,000+ patches | GPL-3.0 | [GitHub releases](https://github.com/surge-synthesizer/surge/releases) (portable build, keep `SurgeXTData` next to it) | `plugins/Surge Synth Team/Surge XT.vst3` |
| `sfizz` | SFZ sampler CLI | BSD-2-Clause | [GitHub releases](https://github.com/sfztools/sfizz/releases) | `plugins/sfizz/sfizz_render.exe` |
| `ample-guitar-m-lite` | sampled acoustic guitar (VST2) | freeware | [Ample Sound](https://www.amplesound.net) free downloads | `C:/Program Files/VSTPlugins/Ample Guitar M Lite II.dll` |
| `ample-bass-p-lite` | sampled P-bass (VST2) | freeware | Ample Sound | `C:/Program Files/VSTPlugins/Ample Bass P Lite II.dll` |
| `ample-cloudrum` | steel tongue drum (VST2) | freeware | Ample Sound | `C:/Program Files/VSTPlugins/Ample Percussion Cloudrum.dll` |
| `odin2` | synth | GPL-3.0 | [GitHub releases](https://github.com/TheWaveWarden/odin2/releases) | `C:/Program Files/Common Files/VST3/Odin2.vst3` |

Anything in `plugins/` or the standard VST3 / VST2 folders is also found automatically (`plugins_list` in the MCP server,
or `listPlugins()` in `engine/vst.mjs`).

pedalboard may refuse a `.vst3` bundle *folder* ("unsupported plugin format or scan failure"); the inner binary
(`<name>.vst3/Contents/x86_64-win/<name>.vst3`) usually loads. If neither works, set `host` to `dawdreamer`.

## First load test

```bash
node test/sfz-test.mjs
```

It renders a vibraphone + trumpet phrase through sfizz with two SFZ instruments built from the CC0 repos, then three
notes through Dexed via pedalboard, falling back to DawDreamer, and prints "OK" or the exact warning for each. Build the
SFZ instruments first with the MCP tool `library_sfz` (for example `build: "Idiophones/Struck Idiophones/Vibraphone/Soft Mallets"`).

## Using a plugin in a project

```json
"guitar": { "type": "vst", "plugin": "ample-guitar-m-lite", "host": "dawdreamer", "lag": 6, "gain": -6, "send": 0.25 }
"keys":   { "type": "vst", "plugin": "dexed", "preset": null, "params": {} }
"harp":   { "type": "sfz", "sfz": "~/.cache/sound-maker/sfz/vsco/<path>.sfz" }
```

`plugin` is a registry id or a path. Notes are written like any other instrument (`notes_add`); velocity comes from the
note's `db` (0 dB = 100) or an explicit `vel`. `sfz` paths may start with `~/`. SFZ instruments come from `library_sfz`
(list, then fetch or build: the .sfz and every sample it references are downloaded with their folder layout kept).

## Your own sample folders

Register a folder of wav / ogg / flac / mp3 files with the MCP tool `library_local_add`, or add it by hand to
`engine/libraries.local.json` (gitignored, so your paths stay on your machine):

```json
{
  "local": [ { "id": "game-sfx", "root": "D:/Assets/my-sounds", "note": "what is in it" } ],
  "avoid": [ { "match": "Xylophone", "reason": "a sample you never want the agent to pick" } ]
}
```

Browse it with `library_browse lib=local search=<regex>` and use files by relative path in a `kit`:

```json
"foley": { "type": "kit", "sounds": { "snare": { "file": "impacts/plastic_hit_01.ogg", "len": 0.25, "rel": 0.1 } } }
```

Check the licence of every sample you render into something you ship. `projects/sfx/build-shape-sorter-touch.mjs` expects
a local library with the id `game-sfx` holding CC0 foley packs and will not run without one.
