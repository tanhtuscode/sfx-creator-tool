---
name: sound-maker
description: Make real-sounding audio - logo stings, sound logos, game/app SFX (UI clicks, rewards, coins, pops), jingles, short music cues and loops - by hand-placing real recorded instruments (free CC0 VSCO 2 CE and VCSL samples) in a code score, rendering offline with Node + ffmpeg, mastering to a target loudness, and exporting WAV + OGG. Use this whenever the user wants to create, compose, produce or tweak any sound, music, jingle, sting, intro/outro sound, notification or game sound effect, asks for "a sound like <brand/game>", wants different instruments mixed, or says existing generated audio sounds fake, beepy, synthetic or soulless - even if they never say "skill", "sample" or "render". Also use it to find free commercial-use instrument samples.
---

# Sound maker

Hand-authored, sample-based audio: every note is a line in a score (time, sample, pitch, level, pan, reverb send), rendered with real recorded instruments. It sounds like played music instead of generated beeps, and any feedback ("hit earlier", "less reverb", "higher last note") maps to an exact edit.

Everything lives next to this file:
- `scripts/engine.mjs` - sampler (pitch shift, envelopes, pan, reverb send), designed layers (`thump`, `bubble`, `riser`), convolution reverb, mixdown
- `scripts/render.mjs` - renders every variant of a score, loudness-matches, limits, exports `.wav` + `.ogg`, draws waveform+spectrogram previews, prints LUFS/peak
- `scripts/fetch.mjs` - browse/download single samples from the CC0 libraries into a shared cache (`~/.cache/sound-maker/samples/<lib>`)
- `scripts/analyze.mjs` - measure real pitch, onset, envelope of samples
- `assets/example-score.mjs` - a complete, working 1.5 s logo sting to copy
- `references/feel-guide.md` - feeling words -> musical choices, templates, a real 7-round iteration history. **Read before composing.**
- `references/libraries.md` - what's in each library, naming/tuning quirks, other free sources. Read when choosing instruments.
- `references/measured-tunings.md` - real roots + cents already measured for ~150 samples. Check before measuring.

Requires `node` (18+) and `ffmpeg` on PATH. No Python. Set `SOUND_MAKER_CACHE` to move the cache.

## You cannot hear the result - work around it honestly
Never claim something "sounds" good. Verify what you can and say so:
- **Numbers**: render.mjs prints length, integrated LUFS and peak per variant.
- **Pictures**: open each `preview/<variant>.png` with the image reader. The top is the waveform, the bottom a log spectrogram. Check that hits land where the score says, the intended peak is the tallest spike, nothing cuts off abruptly (a hard vertical edge = a sample cut without release), swells actually swell, tails fade to nothing.
- **Pitch**: only trust measured roots (analyze.mjs). Names are often an octave off.
Then tell the user plainly that you checked by numbers and images, and ask them to listen.

## Workflow

### 1. Pin down the feel before writing a note
One round of questions here saves many render rounds (the history in feel-guide.md took 7 rounds because the target - "warm organic timbres + game excitement + 1.5 s" - was never asked for). Ask, ideally with AskUserQuestion and concrete options:
- **Use and length**: logo sting / UI SFX set / jingle / loop; exact seconds (a "Supercell-like" sting is ~1.5 s).
- **Vibe**: offer 3-4 named directions with a one-line description each (e.g. punchy-cinematic, playful-organic, lo-fi chill, ambient). Include energy level.
- **Brand/art**: ask for the logo or key art if it exists - it changes the palette (a hand-painted leaf logo ruled out brass).
- **References**: a game/brand they like, and what specifically (speed? instruments? the "pop"?). Make something original - never copy a reference's melody.
- **Melody or not**: signature tune, single chord "bloom", or pure SFX.
If the user just says "make it", pick a sensible default from feel-guide.md, state it in one line, and offer 2 variants that differ on one axis (e.g. kalimba-led vs marimba-led) so their pick tells you which way to go.

### 2. Pick instruments and fetch only what you need
Use the vibe table in `references/feel-guide.md` and the catalog in `references/libraries.md`.
```bash
node <skill>/scripts/fetch.mjs vcsl dirs "Idiophones" --depth 4        # browse
node <skill>/scripts/fetch.mjs vcsl ls "Idiophones/Struck Idiophones/Vibraphone/Soft Mallets"
node <skill>/scripts/fetch.mjs vcsl get "Vibes_soft_.*_v1_rr1" "Cajon_hit1_f_rr1"   # download (regex on repo path)
```
Downloads are cached per machine and reused by later sessions; check `fetch.mjs <lib> where` before re-downloading.

### 3. Measure what you'll use
Check `references/measured-tunings.md` first. For anything new:
```bash
node <skill>/scripts/analyze.mjs pitch <wav|dir>        # winds, strings, brass, keys
node <skill>/scripts/analyze.mjs peaks 200 2000 <wav>   # bells, glock, kalimba, chimes, timpani, glasses
node <skill>/scripts/analyze.mjs env <wav>              # when does a sweep/swell peak? (to land it on a hit)
```
Write the measured root and cents into the score. Re-pitch samples at most about +-3 semitones - further sounds chipmunked or muddy; fetch a closer note instead. Consider appending new measurements to measured-tunings.md so the next session can skip this.

### 4. Write the score
Copy `assets/example-score.mjs` next to the project (e.g. `<project>/audio-src/<name>.mjs`; keep sources in the repo, not the samples) and edit. A score default-exports:
```js
export default {
  prefix: "Brand_Sting_",                 // output file prefix
  length: 1.5, fade: 0.6,                 // seconds (length can be { variant: s }); cosine fade at the end
  reverb: { rt60: 0.8, wet: 0.35, bright: 7000, dark: 1500, darkTime: 0.35, predelay: 0.012 },
  master: { lufs: -15, ceiling: -1, treble: -1 },   // also highpass (Hz), trebleHz, ogg (vorbis quality 0-10)
  samples: { key: ["FileNameWithoutWav", "RealRoot" | null, cents] },
  variants: { "A-name": (m) => { m.play({...}); m.thump({...}); } },
};
```
Mix API (`m`): `play({ t, s, note, db, pan, send, att, len, rel, trim })`, `thump({ t, note|hz, db, decay, drop, drive })` (low punch phones can feel; with `drop` ~0.15 and a longer decay it doubles as a sine sub under a bass note), `bubble({ t, note, db, glide, decay, pan, send })`, `riser({ t, dur, from, to, db, send })` (from > to sweeps down), `vinyl({ dur, clicks, db, hiss })` (lo-fi crackle + hiss).

**Loops (background music)**: set `loop: true` (and `loopTail`, default 4 s) with `length` = an exact number of bars. Everything ringing past the end is wrapped onto the start, no fade. Write the last bar so it leads harmonically into bar 1. For music, compute times with a helper like `at(bar, beat)` (with swing) rather than raw seconds - see `references/feel-guide.md` templates. `master.lowpass` (Hz) darkens lo-fi.

Writing rules that make it sound played, not generated (the why is in feel-guide.md):
- Place every note deliberately; no random choices. Name the musical idea in a comment above each block (pickup, hook, hit, tail) so the user and the next edit can find it.
- Shape dynamics: the main hit/landing is the loudest moment; pickups and run-ups sit ~3 dB under it.
- Hand-written micro-timing: ensembles 3-14 ms apart (low brass late), chords rolled 4-30 ms.
- Cut sustained samples with a release (`len` + `rel` 0.4-0.9 s) - a short `rel` leaves an audible hard stop.
- Sweeps and risers end exactly at the hit (`len` = hit time - start), or they smear it.
- Short notes come from short samples (staccato/struck), never from slow-attack sustains.
- Phones have no bass below ~100 Hz: give low hits harmonics (`thump` with drive, piano/cajon layers).

### 5. Render and check
```bash
node <skill>/scripts/render.mjs <score.mjs> <outDir>           # all variants
node <skill>/scripts/render.mjs <score.mjs> <outDir> --only A-name
```
For anything longer than a few seconds, also measure section balance and the loop seam - pictures of 90 s hide both:
- short-term loudness every few seconds: `ffmpeg -i <wav> -af ebur128 -f null - 2>&1 | grep "S:"`; sections more than ~3 dB under the main section sound like the song deflating (soft samples such as felt piano add little loudness - push them or double them).
- seam: the sample jump between the last and first sample should be no bigger than ordinary sample-to-sample steps near the start, and the first/last second RMS should be close.

Read the printed table and open every preview PNG. Fix what the picture shows before showing the user (e.g. the hit not tallest -> lower the run-up; a hard edge -> longer `rel`; a dip where a swell should be -> something loud at t=0 is decaying under it).

### 6. Deliver
Give: a short timeline table (time -> what you hear -> why), the variants and how they differ, LUFS/length, the full absolute paths to the WAVs (OGG beside them for engines), the score path, and 3-5 concrete knobs they can ask for. For game engines use the `.ogg` (Unity: Vorbis; short SFX "Decompress On Load", music "Streaming").

### 7. Iterate one feeling at a time
Translate each reaction with the "words users say" list in feel-guide.md, change only what the feedback touches, keep a signature motif fixed across rounds once the user likes it, and re-render + re-check images every round. If a reaction is vague twice in a row, stop guessing and ask with options (step 1).

## Licensing notes for the user
VSCO 2 CE and VCSL are CC0 - commercial use, no credit required. Designed layers are generated in code. Original melodies only: a sound "like" a brand means similar energy and length, not its notes.
