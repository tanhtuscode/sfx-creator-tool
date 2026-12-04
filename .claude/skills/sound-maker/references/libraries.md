# Sample libraries

Both libraries are **CC0** (public domain): free for commercial games and apps, no credit, no royalties.
Browse with `scripts/fetch.mjs <lib> dirs|ls`, download single files with `get <regex>`; nothing needs the full multi-GB download.

## Contents
- VSCO 2 CE (`vsco`) - folders and what each is good for
- VCSL (`vcsl`) - folders and what each is good for
- Quirks that cost time if you don't know them
- Other free sources (not wired into fetch.mjs)

## VSCO 2 Community Edition - `vsco` (github.com/sgossner/VSCO-2-CE)
Chamber orchestra plus percussion. Good for anything "orchestral", cinematic, fanfare, cartoon brass.
- `Brass/` Trumpet, F Horn, Tenor Trombone, Tuba, OldTrombone - `stac/` (short stabs, great for hits), `sus/`, `vib/`. Layers `v1..v4` = soft..loud, `rr1/rr2` = alternate takes.
- `Woodwinds/` Flute (`stac`, `susvib`, `susNV` non-vibrato), Clarinet, Oboe, Bassoon, Piccolo.
- `Strings/` Violin/Viola/Cello sections (`Pizz`, `spic`, `susVib`, `trem`), Solo Violin, Solo Contrabass, Harp (`KSHarp_<note>_mf`).
- `Percussion/` Glock, Marimba, Xylo, Timpani (pitched hits + rolls), `temp/` (triangles, tumba, vibraring).
- `VSCO 1 Percussion/` bass drums, snares, cymbals (clash/suspended, soft-mallet rolls and swells), gong, triangle, `varWood/` (log/slit drum, shaker), `varMetal/various/` (cabasa, sleigh bells, wind chimes, bell tree, agogo, cowbell, flexatone).
- `Keys/` organ, upright pianos. `Miscellania Raw/` glock glisses, Nepalese bells, misc FX (zaps, bubbles, sirens - mostly odd).

## VCSL - `vcsl` (github.com/sgossner/VCSL)
Broader and more "world / modern". Good for cosy, organic, playful, ambient, lo-fi-ish sounds.
- `Idiophones/Plucked Idiophones/` Kalimba (Kenya, Tanzania), several Mbira - playful, organic, game-friendly.
- `Idiophones/Struck Idiophones/` Vibraphone (`Soft Mallets`, `Hard Mallets`, `Bowed` - bowed = ethereal pad), Marimba (`loud/med/soft`), Glockenspiel, Xylophone, Hand Chimes, Tubular Bells, Bell Tree (`Stroke` = glissando sweep), Mark Trees (wind-chime sweeps), Finger Cymbals, Claves, Woodblock, Cajon, Claps, Shakers, Tambourines, Cowbells, Slit Drum, Triangles, Agogo.
- `Idiophones/Friction Idiophones/Wine Glasses` - rubbed glass drones, `Sustains/Slow` swell in by themselves: instant ambient pad.
- `Membranophones/` Bongos, Conga, Darbuka, Frame Drum, Toms, Snares, Bass Drums, Timpani, `Ocean Drum` (soft wind/waves wash).
- `Chordophones/Zithers/` Grand Pianos (Kawai, Steinway; `v1` = very soft felt-like), Upright pianos, Harpsichords, Psaltery, Dan Tranh; `Composite Chordophones/` Concert Harp, Folk Harp, Strumstick.
- `Aerophones/` Recorders, Ocarina, Harmonicas, Tenor Sax, Saxello, Didgeridoo, Pipe Organ, toy train whistle, ball whistle.
- `Electrophones/TX81Z` - a few FM synth patches (clavisynth, FM piano).

## Quirks that cost time if you don't know them
- **Octave names**: most VSCO and VCSL instruments are named one octave **below** their real pitch (trumpet "D4" sounds D5; marimba "C4" sounds C5; flute "C4" sounds C5; VCSL piano "A#2" sounds A#3). **VSCO harp names are real pitch.** Always run `analyze.mjs pitch` (or `peaks`) and write the measured root into the score. See `measured-tunings.md` for values already measured.
- **Detuned by design**: wine glasses (water-tuned, up to +45 cents), kalimbas (hand-tuned, +-40 cents per tine), timpani (principal tone, not lowest partial). Pull them onto exact notes with the cents field.
- **YIN fails on bells and bars**: glock, kalimba, chimes, timpani, glasses fool the quick pitch detector (octave or partial errors). Use `analyze.mjs peaks <lo> <hi>` and pick the strongest peak in a sensible range.
- **Leading silence**: some samples start 75-260 ms late (bass drum ~80 ms, crash ~110 ms, triangle ~90 ms, ocean drum ~140-260 ms, Tanzania kalimba ~100 ms). The engine trims to 10% of peak automatically; use `trim: false` only for sounds whose slow swell *is* the point (bowed vibes, glasses).
- **Slow attacks**: sustained flute/glass/bowed samples take 50-900 ms to speak; never use them for short notes - use the `stac` / struck versions.
- **Tanzania kalimba** rings sympathetically (other tines buzz along), so its spectra are messy; the **Kenya** kalimba is cleaner. Kenya mbira also has a natural buzzy rattle after hits - charming, but mention it to the user.
- **Very quiet takes**: VCSL piano `v1` and some glock/harp files peak around 0.01-0.05; the engine peak-normalises, so set levels in the score, not by choosing files.
- **Flat cache**: fetch.mjs stores files by base name; if two folders hold the same file name, narrow the regex (it warns).

## Other free sources (manual download, check licences per pack)
- **Spitfire LABS** (free VST plugins; royalty-free for commercial music including games, but not for making sample libraries) - needs a DAW, not wired into this pipeline.
- **Sonatina Symphonic Orchestra** (SFZ, CC Sampling Plus - read the licence before shipping).
- **Kenney audio packs** (Interface Sounds, UI Audio - CC0 ready-made UI clicks/confirms).
- **jfxr** (ttencate/jfxr) browser SFX designer - sounds you make are yours for commercial use; good for retro/arcade blips.
- **GeneralUser GS** SoundFont + FluidSynth - full General MIDI set for quick multi-track MIDI renders; sounds more "generic/generated" than hand-placed samples.
- Avoid: "The Jazz Page" soundfonts (non-commercial only).
