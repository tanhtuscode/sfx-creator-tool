# Mixing: levels, layers, depth

A mix where everything is equally loud has no front and no back, and the listener cannot follow anything. Mixing is
deciding what is in front, what is behind, and who owns which frequency range. In SoundToolCreator every rule below is
a parameter, and every render prints a mix map you can check.

## 1. Static balance by role (do this first)
Give every track a `role` and turn on project `mix.auto`: each track is set to its role's loudness (gated, K-weighted,
measured on the track itself), so balance does not depend on how loud a sample or plugin happened to be.

| role | LU vs the anchor | notes |
|---|---|---|
| kick | 0 | the anchor in dance music |
| vocal / lead | 0 / -1 | the anchor in songs; the thing the listener follows |
| snare, clap | -1.5 | backbeat |
| drums (combined kit) | -2 | |
| bass | -2 | sub one: -3 |
| keys | -6 | piano, Rhodes, organ comping |
| chords | -7 | sustained chord synths |
| arp, layer | -9 | doubles and supporting lines |
| hats, perc | -11 | they read loud because they are bright; keep them low |
| strings | -12 | |
| pad | -13 | |
| fx (risers, impacts) | -14 | |
| texture | -15 | vinyl, ambience, sparkle |

Adjust with `trim` (dB) per track; override any role with `mix.targets`. Rule of thumb: at most 4 tracks within 3 dB
of the loudest (kick, lead, snare, bass); everything else 6-15 dB below.

## 2. Depth: front, middle, back (`depth` 0..1)
Distance cues: quieter, darker, wetter, more pre-delayed. `depth` does all of them at once: high shelf -9 dB*depth at
3.5 kHz, low shelf -3 dB*depth at 180 Hz, -3 dB*depth level, +0.35*depth send to the long hall.

| layer | depth | what goes there | reverb |
|---|---|---|---|
| front | 0-0.1 | kick, bass, lead/vocal, snare | dry or short room only |
| middle | 0.2-0.4 | keys, guitars, hats, layers | room + a little delay |
| back | 0.6-0.9 | pads, strings, textures, backing vocals | long dark hall (rt60 2-3 s, 35-40 ms pre-delay) |

Two reverbs: `reverb` = short bright room (0.6-0.9 s) for close parts via per-note `send`; `hall` = long dark hall for
far parts via `fx.hall` and `depth`. Reverb returns are high-passed (room 150-180 Hz, hall 300+ Hz): kick, bass and sub
stay dry and mono.

## 3. Frequency ownership (EQ carving)
Each range has one owner; the others make room with a cut, not by being turned down overall.
- sub (20-90): kick and bass only. High-pass everything else (pads 300-450 Hz, keys 150-200, lead 200-300, hats 2-3 kHz).
- bass (90-250): bass owns it; the kick's body sits there via sidechain ducking of the bass (5-7 dB).
- low mids (250-800): mud. Cut 2-4 dB around 300-450 Hz on keys, pads, drums.
- mids (800-2500): the lead's melody. Dip keys/pads/claps 2-4 dB where the lead sits.
- presence (2.5-5 kHz): lead and snare crack. Small boost on the lead (+2 dB at 2.5-3 kHz), cut pads there (-3 to -4).
- air (8 k+): hats, cymbals, breath. Tame harsh hats with a shelf.
Read `band owners` in the mix map: a `masking` flag means two parts own the same band almost equally.

## 4. Dynamics
- Per track: compress what must be steady (lead, keys) 2-4 dB; parallel compression on drums (mix 0.4-0.6).
- Master glue: 1-2 dB average reduction at most; if the report says more, raise its threshold.
- Master loudness: -13 to -14 LUFS for a mix check, true peak -1 dBFS; peak-to-loudness (PLR) 10-13 dB keeps punch; under 8 dB is squashed.
- Movement: sections should differ by 2-6 dB (LRA 4-8 LU); hooks can be brighter instead of louder.

## 5. Stereo
Kick, bass, sub, lead centre and mono (`width: 0` on bass). Hats, layers, pads wide (`width` 1.4-1.8, `haas` 6-12 ms
on mono synths). Pan percussion lightly left/right so the centre stays clear.

## 6. Checklist after every render (mix map)
1. Does the level column step down by role, or are 5+ tracks within 3 dB? (`flat balance` flag)
2. Is any pad/keys/perc/fx as loud as the core? (`supporting parts` flag)
3. Do back tracks have reverb -10 to -14 dB and front tracks drier than -18 dB? (`no depth` flag)
4. Does each band have one clear owner? (`masking` flags)
5. Glue average under 2 dB, PLR over 9 dB.
