# Feel guide: from words to musical decisions

Users describe sound in feelings ("punchy", "soft", "too royal", "no soul", "too zen", "like Supercell"). This file maps those words to concrete choices, and records what went wrong in real sessions so you skip those rounds.

## Contents
- Why "generated" music sounds soulless
- Vibe -> palette, melody, rhythm, space, loudness
- Templates: logo sting, UI/reward SFX, short cue, loop
- Words users say, and what they usually mean
- A real iteration history (logo sting, 7 rounds) and what to ask up front instead

## Why "generated" music sounds soulless
A user rejected an algorithmic MIDI tune as "too generative, no soul". The causes were all fixable:
- dice-roll note choices (random walking bass, random voicings) -> **write every note on purpose**
- flat velocities -> **shape loudness across a phrase**; the landing note is the loudest, pickups are softer
- everything exactly on the grid or uniformly jittered -> **hand-placed micro-offsets** (tuba speaks 10-14 ms late, horns sit behind trumpets, chords roll 4-30 ms)
- dry General-MIDI samples -> **real recorded instruments + a reverb send per sound**
- synth sine/square "beeps" -> users hear them as fake; use samples; keep designed layers (thump, bubble, riser) as seasoning under real instruments
- **loops heard over and over** expose any repetition (a game track looping for minutes was called "auto-generated" even with hand-written notes). The causes were the same ostinato, drum bar and comping rhythm in every bar, flat velocities and a single sample layer. Fixes:
  - write the song as section tables where every bar picks its own comping/bass/drum pattern; no two sections are identical
  - use the instrument's velocity layers by dynamics: soft = duller layer, accents = brighter layer
  - give each 8-bar phrase a gentle swell
  - give every note a small fixed "feel" offset in time (+-5-8 ms) and level (+-1 dB), keyed by a hash of its position so renders stay identical (a fingerprint of one performance, not dice rolls)
  - add more chord variety and a contrasting solo/breakdown, and make loops longer (2.5-3 min)

## Vibe -> decisions
| Vibe | Palette | Melody / harmony | Rhythm / shape | Space & level |
|---|---|---|---|---|
| **Punchy / epic** | brass stabs, timpani, bass drum, crash, low thump | dominant pickup -> tonic hit ("ba-BAM"), full voicing | short gap (~30 ms) before the hit makes it hit harder | room ~1.1 s, -12 LUFS |
| **Cute / cartoon** | xylophone, marimba, pizzicato, glock, triangle | grace notes into a chord "BING" | bouncing-ball tail: repeats coming sooner and softer (0.25, 0.19, 0.14, 0.10 s) | -13 LUFS |
| **Royal / fairy-tale** (users often *don't* want this) | harp, flute, glock, brass | melody climbing a major triad (sol-mi-do'), arpeggiated fanfares | | |
| **Soft / warm / leafy** | marimba, flute, harp, slit drum, pizzicato, cabasa/shaker rustle | stepwise tune, add9 chord | slower; landing note loudest; long flute release (0.6-0.9 s) | darker reverb, treble -3 dB, -18 LUFS |
| **Ambient / zen** | wine glasses, bowed vibes, felt piano, hand chime, ocean drum | falling phrase on 9th-7th-5th of a maj9 chord, gaps lengthening | slow swell from silence (att 0.9-1.1 s), no drums | rt60 2.6 s, wet 0.65, -18 LUFS, 4 s |
| **Exciting / "let's play"** | kalimba, marimba, cajon, claps, shaker, bongos, bell tree / wind-chime sweep | short syncopated hook that hops; land a 16th **early** on a bright "pop" chord | pickup run -> groove -> pop -> 2-note "wink" | small room rt60 0.8-1.2, -15 LUFS |
| **Supercell-short** | as "exciting" | run-up of 4 quick 16ths (~75 ms apart) | everything serves ONE hit at ~0.3 s; sweep cut exactly at the hit; total 1.5 s | pop ~3 dB above the run-up; -15 LUFS |

Royal comes from **rising triadic tunes on harp/flute/glock/brass**. To avoid it: falling or stepwise lines, notes on chord colours (9th, maj7, 6th), wood/kalimba/vibes timbres.
Zen comes from **no rhythm and no payoff**. To add excitement without losing warmth: add a pulse and one clear peak.

## Templates
**Logo sting (1.5-3 s)**: run-up (0.2-0.5 s) -> hit (the loudest moment, everything lands together, low end + transient + bright chord) -> small tag/echo (optional) -> tail fade. Sweeps/risers must end *at* the hit, never ring through it. Check: the waveform's tallest spike is the hit.
**UI / reward SFX (0.1-0.8 s)**: one or two struck notes (marimba/kalimba/glock) a 3rd or 5th apart rising for "success", falling for "cancel"; a click (woodblock/clave) under taps; a coin = two high bell notes 60-80 ms apart. Master each to the same loudness so the set feels consistent (-16 to -14 LUFS).
**Short cue / jingle (3-8 s)**: 1-2 bars with a real bass line and chord, melody with a clear rhythm, end on a held chord.
**Background loop**: write exact bars; render one pass plus tail, cut at an exact beat boundary and add the ringing tail back onto the start so the loop is seamless; avoid modulated FX whose phase breaks the seam; master around -16 LUFS.

## Words users say -> usually means
- "punchy" -> stronger transient + low end, shorter, louder hit relative to the rest
- "soft", "relax" -> slower, quieter attacks, darker reverb, lower LUFS, fewer drums
- "memorable" -> a 3-4 note motif with a distinctive rhythm (fit it to the brand name's syllables), reused across variants
- "too royal / orchestral" -> drop harp/flute/brass, stop climbing triads
- "too zen", "no excitement" -> add rhythm, a pickup, and a peak
- "quicker", "like Supercell" -> under 2 s, get to the hit in ~0.3 s
- "sounds generated / no soul" -> hand-place everything, dynamics, micro-timing, real samples

## Real iteration history (LeafyLab studio logo, one session)
1. Brass "ba-BAM" + timpani + crash (punchy, Supercell-like) -> user showed the logo: hand-painted leaf -> "leafy, soft but memorable"
2. Marimba/flute/harp, signature "LEA-fy LAB" -> "more soft and relax"
3. Slower and darker -> "too royally" (rising triad on harp/flute = fanfare)
4. Asked with options -> "ambient zen" + new non-fanfare melody -> glass pad, falling phrase
5. -> "too zen, can't feel the excitement of playing a game"
6. Kalimba "Leaf Hop" with groove and early-landing pop (3 s)
7. -> "quicker, like Supercell, only 1.5 s" -> "Leaf Pop" (the example score)

**Lesson**: the target was "warm organic timbres + game energy + 1.5 s" from the start. Ask up front - see SKILL.md step 1 - and show the brand art early; it changes the palette.
