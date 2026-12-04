# SoundToolCreator: how an agent composes here

You cannot hear. You can measure, look and edit. Work in this loop:

1. **Pin the brief**: use, length (bars/seconds), tempo, key, vibe, references (energy and instruments, never their notes), loop or one-shot.
2. **Pick real instruments**: `library_browse` / `library_fetch` from the CC0 libraries (VCSL, VSCO 2 CE). Prefer struck/staccato samples for short notes, sustained ones only for pads. Fetch 3-6 notes per instrument spread over the range you need; a note is re-pitched from the nearest sample (keep it within 3 semitones).
3. **Measure before trusting a name**: `sample_measure` (pitch for winds/strings/keys, peaks for bells/bars/kalimba/timpani, env for swells). Many names sit an octave low (VCSL sax, piano, marimba, vibes; VSCO brass/woodwinds), TX81Z FM piano is real pitch, clavisynth sits two octaves low. `tunings_get` has what is already measured. Write the measured `root`/`cents` into the instrument.
4. **Write the project** with `instrument_set`, `track_set`, `notes_add`. Every note carries `db`, `ms`, `pan`, `send`; every instrument has a `lag` (where that player sits against the grid).
5. **Render** (`render`): read the numbers and the picture (waveform on top, log spectrogram below). Fix what they show before you show the user.
6. **Iterate one feeling at a time**; keep a motif fixed once the user likes it.

## Instrument sources, from most to least natural

1. **SFZ instruments through sfizz** (`library_sfz build` -> `{ type: "sfz", sfz }`): a whole recorded instrument with its round robins and velocity layers; the player picks the layer from velocity, so write `vel` (or `db`) per note. Best for orchestral, mallets, piano, kalimba lines with many notes.
2. **Plugins** (`plugins_list` -> `{ type: "vst", plugin, host }`): Ample Guitar M Lite / Bass P Lite / Cloudrum (sampled guitar, bass, tongue drum), Dexed (DX7), Surge XT (synth). Run the first load test from PLUGINS.md if `installed` is false or a render warns.
3. **Sampler** (`{ type: "sampler" }`): a few measured CC0 samples re-pitched up to 3 semitones; quick and exact; velocity by choosing the layer file (v1 soft .. v3/v4 loud).
4. **Local library** (`library_browse lib=local`): the user's own folders (the game SFX pack) as `kit` sounds by relative path (`guns/ak47/ak47_shoot.ogg`): gun shots as snares/kicks, mag clicks as rims, Kenney bleeps as UI.
5. **Synthesized voices** (`drums`, `reese`, `juno`, `organ`, `vowel`, `sub`, `kick`, `riser`): deterministic, parameterised; the right choice for drum-machine genres. `juno` is a Juno/JX polysynth whose knobs are TAL U-NO-LX 0..1 values (the Reverb Machine Mac DeMarco presets translate directly: see research/reference/chamber-of-reflection.md).
6. **Excluded**: the registry's `avoid` list (currently the VCSL tenor sax: the user judged it bad) is refused by `instrument_set`.

## Theory before notes (theory_* tools; the `music-theory` skill has the full rules)

Key and mode from the feel -> `theory_templates` / `theory_progression` for 4-8 bars that turn around into bar 1 ->
`theory_voicelead` for the chord notes -> `theory_tensions` while writing the melody (strong beats on chord/colour tones,
one peak per phrase) -> `theory_melody_check`. Then a start (impact on bar 1), a breakdown and a drop; LRA of 3-6 LU.

## Game SFX

One sound = one small project: `seconds` set (0.15-2.5 s), `loop: false`, notes placed with `t`/`dur` in seconds, master
`{ norm: "momentary", target }` so every sound in a set is matched by its loudest moment. Layer, do not use one source:

- **transient** (the first 5-20 ms): claves, wood click, cajon, a noise burst (`blip` wave white, hold 0.002-0.01).
- **body / pitch**: mallets (glock, marimba, xylo, kalimba) for friendly sounds; `blip` square/triangle sweeps for arcade.
- **weight**: `kick` thump tuned 45-120 Hz for hits, explosions and big rewards.
- **tail / air**: wind chimes, triangle, a little room reverb; hall only for explosions and big wins.

Recipes (projects/sfx/build-sfx-pack.mjs has all of them): coin = two high notes a fourth apart, 60-80 ms apart (glock +
square blip with `arp [[0.075, 1.335]]`); confirm = rising fifth on marimba, cancel = falling; error = two low filtered
square buzzes; jump = square sweep up 150 -> 550 Hz; laser = square sweep down 1.7 k -> 200 Hz; power-up = square sweep
up with vibrato + a mallet arpeggio climbing with it; hit = cajon + low-passed noise + 110 Hz thump; explosion = noise
low-passed 5 k -> 250 Hz over 1.5 s + bit-crushed pitched noise + bass drum + 48 Hz thump + quiet crash; whoosh =
band-passed noise sweeping up with a slow attack.

Loudness ladder (loudest-moment LUFS): hover -24, click -21, cancel -19, confirm/error/pop/whoosh -18, jump -17,
coin/collect/laser/hit -16, power-up -15, level-up -14, explosion -12.5. Make 2-3 variations of anything the player hears
often (clicks, coins, jumps, hits, footsteps): shift pitch 1-2 semitones, swap the transient sample, change the noise seed.

## Mix in layers (the full rules: music-theory skill, references/mixing.md)

1. `project_set mix={auto:true}` and give every track a `role` (track_set): levels then follow the role table (kick 0,
   lead -1, snare -1.5, bass -2, keys -6, chords -7, layer -9, hats/perc -11, strings -12, pad -13, fx -14, texture -15 LU)
   whatever the raw sample or plugin level. Fine-tune with `trim`.
2. Give every track a `depth`: 0 front (kick, bass, lead, snare), 0.2-0.4 middle (keys, hats, layers), 0.6-0.9 back
   (pads, strings, textures). Set `hall` on the project for the back layer; keep `reverb` as a short room.
3. Carve with `fx.eq`: high-pass everything but kick and bass, cut 300-450 Hz mud on keys/pads, dip pads/keys/claps where
   the lead's melody sits, small presence boost on the lead.
4. Render and read the mix map: levels should step down by role, back tracks wetter than front, one owner per band,
   no flags. Glue average under 2 dB.

## What makes it sound played, not generated

- Place every note on purpose. No random choices; the project's `feel` adds a fixed, hash-keyed +-ms/+-dB fingerprint so renders stay identical.
- Dynamics shape phrases: the landing/hook note is the loudest, pickups about 3 dB under, ghost notes 10-14 dB under the backbeat, accents on the off-8ths for hats.
- Micro-timing by role: bass tight (lag -2 ms), kick on, snare +3, clap +9, hats +6, chords +8 and rolled (ms 0/5/10/15 per voice), lead/vocal-like lines laid back +15-20. Ensembles 3-14 ms apart (low instruments late).
- Swing: set `swing` 0.54-0.62 for shuffle (UK garage 0.58, house 0.55); straight 0.5 for techno/trap-style grids.
- No two bars identical: vary the drum pattern (ghosts, rimshots, open hat, kick pickup), the bass pattern and the comping rhythm per bar; give each 8-bar phrase a gentle swell; write a breakdown and a drop.
- Short notes come from short samples; sustained samples are cut with `len` + `rel` 0.1-0.9 s (a short release leaves an audible hard stop).
- Sweeps (`riser`) end exactly on the hit (`len` = steps until the hit).
- Low end: a `sub` instrument under the bass and a designed `kick`; phones have no bass below 100 Hz, so give low notes harmonics (FM piano or piano an octave up at -10 dB).
- Reverb is a per-note `send` (0 for sub/kick, 0.1 hats, 0.3 snare/chords, 0.4 leads); keep `rt60` under 1.2 s for anything rhythmic.
- Loops: `loop: true`, exact bars, and the last bar must lead harmonically into bar 1 (V or bVII chord, bass on the 5th or the leading tone).

## Reading a render

- `lufs` near the target and `truePeak` under the ceiling; if the integrated loudness is more than 1 dB under target the limiter is working too hard: lower the kick/sub a few dB.
- `perSegment`: any bar more than 3 dB under the median sounds like the song deflating (unless it is a deliberate breakdown, and even then keep it within ~3 dB by pushing pads and hats).
- `bands`: sub -3..-6, bass -5..-8, lowMid -6..-9, mid -10..-14, high -17..-21, air -22..-26 (dB relative to total) is a balanced club mix at this analysis; a bar with sub under -15 has no low end.
- `seam.ok` must be true for loops (jump no bigger than ordinary steps, no leading silence, first/last second within 3 dB).
- `onsets`: `offMs` beyond +-25 ms from the swung grid means a hit is not where the score says (slow-attack sample, missing trim, wrong lag).
- Picture: hits should line up with bars; the tallest spikes should be the drops; a hard vertical edge in the spectrogram is a cut without release; a swell should rise, not dip.

## Genre cheat sheet (tempo / grid / feel)

- UK garage 2-step: 130-135 BPM, kick on step 0 and 10 (beat 1 and the "and" of 3), snare+clap on 4 and 12, shuffled hats late, swing 0.58, ghost taps, rimshots, sub mirrors the kick, piano/organ stabs on offbeats, chopped vocal-like slices.
- House: 120-126, four-on-the-floor kick, open hat on the offbeats, swing 0.54, piano/organ stabs, bass on the "and"s.
- Lo-fi hip hop: 70-90, swing 0.6, soft piano (v1 layers), vinyl texture, lazy snare +15 ms.
- Drum and bass: 170-176, straight, breakbeat snare on 4 and 12 with ghosts, reese/sub bass in 2-bar phrases.
- Cinematic sting: 1.5-3 s, run-up -> hit (everything lands together) -> tail; see the sound-maker skill's feel guide.
