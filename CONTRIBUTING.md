# Contributing

Thanks for helping. Bug reports, new instrument types, effects, analysis metrics and example projects are all welcome.

## Setup

```bash
git clone https://github.com/tanhtuscode/sfx-creator-tool.git
cd sfx-creator-tool
npm install
```

You need Node 20+ and `ffmpeg` on PATH. Samples are downloaded on first use into `~/.cache/sound-maker`
(set `SOUND_MAKER_CACHE` to move it). Plugins are optional, see [PLUGINS.md](PLUGINS.md).

## Before you open a pull request

```bash
npm test                                          # MCP smoke test: builds and renders a small project
node engine/render.mjs projects/night-bus-v2.json # a full render; check the printed LUFS, peak and warnings
```

- Keep the score format backwards compatible, or migrate existing files in `projects/` in the same change.
- Rendering must stay deterministic: no `Math.random()` in anything that shapes the audio; use the hash-keyed helpers.
- Do not commit audio renders, plugin binaries, installers or machine-specific paths. Put your own paths in
  `engine/libraries.local.json` (gitignored) and use `~/` for paths under your home folder.
- Only add samples or presets whose licence allows redistribution, and say where they come from.

## Reporting a bug

Include the project JSON (or the smallest one that shows the problem), the command you ran, its full output, your OS,
Node and ffmpeg versions.
