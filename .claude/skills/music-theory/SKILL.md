---
name: music-theory
description: Compose music that has a start, a groove and emotion - harmony (keys, chord extensions, borrowed chords, voice leading, tension/release), melody writing (contour, chord tones vs colour tones, call and response, motif development), rhythm feel (swing, syncopation, where each player sits) and arrangement energy curves - for any genre, with a UK garage / house / lo-fi / cinematic cheat sheet. Use whenever the user asks to write, fix or judge a chord progression, melody, bass line, hook, arrangement, or says music sounds flat, boring, generic, AI-like, has no emotion or no start; also when picking keys, scales or voicings for a project in SoundToolCreator (engine/theory.mjs + MCP theory_* tools do the computation).
---

# Music theory for composing agents

You cannot hear. Theory is how you reason about what will land. Compute, do not guess: SoundToolCreator exposes
`theory_scale`, `theory_chord`, `theory_progression`, `theory_voicelead`, `theory_tensions`, `theory_melody_check`
and `theory_templates` (engine/theory.mjs). Read `references/harmony.md`, `references/melody.md`,
`references/rhythm-arrangement.md` before writing; `references/genres.md` has per-genre defaults.

## The five things listeners call "emotion"

1. **A start**: something announces bar 1 (an impact, a chord fortissimo, a vocal/lead note, a riser landing). A track that fades in on hats has no start.
2. **Tension and release**: a chord that wants to resolve (V7, V7b9, ii7b5 in minor; bVII or IV with a 9th in major), a melody that climbs to its highest note once and comes down, a breakdown that removes the beat and a drop that brings it back louder.
3. **Colour**: 7ths, 9ths and 13ths on chords, melodies that rest on the 9th or the 6th rather than the root, one borrowed chord per 8 bars (iv in major, bVI or bII in minor, III maj7 in minor for a lift).
4. **A singable motif**: 2-4 notes with a distinctive rhythm, stated, repeated, varied (transposed to the next chord, inverted, stretched), answered.
5. **Dynamics**: phrases swell to a peak and relax; sections differ by 3-6 dB; velocity follows the line (the top note is the loudest), accompaniment under the lead drops 6 dB.

## Workflow

1. Pick key and mode from the brief (sad/soulful: minor or dorian; hopeful: major with vi-IV; dark: phrygian; dreamy: lydian/maj7s).
2. Build the progression from a template (`theory_templates`) or roman numerals (`theory_progression`), 4 or 8 bars, with the last chord pulling back to bar 1 (loops!). Add ONE moment: a borrowed chord, a split bar (two chords), or a secondary dominant.
3. Voice-lead it (`theory_voicelead`): each voice moves by step, 9th or 7th on top. Bass plays roots (and 5ths/octaves on pickups).
4. Write the melody over the chords with `theory_tensions`: strong beats on chord or colour tones, passing tones between, one leap per phrase resolved by step, a clear peak in bar 3 of 4. Check with `theory_melody_check`.
5. Phrase it: call (2 bars, ends open) / response (2 bars, ends closed). Second time through: vary, do not repeat.
6. Arrange the energy curve (`references/rhythm-arrangement.md`): intro hook -> verse/groove -> build -> drop -> breakdown -> drop 2 -> out. Every 8 bars something enters, leaves or changes.
7. Mix in layers (`references/mixing.md`): every track gets a role (auto loudness staging), a depth (front, middle, back), and an EQ cut where another part owns the range. Never leave all tracks at similar levels.
8. Render, read the numbers, the mix map and the picture, then fix balance and depth before notes.

## Anti-patterns that read as "AI"

- Four chords looping with the same rhythm and the same voicing for 32 bars.
- Melody that only uses chord roots and thirds on the beat; no passing tones, no syncopation, no peak.
- Everything playing all the time; no space; nothing ever drops out.
- Static velocity; every bar the same loudness; no intro impact; no turnaround.
- Synth "vowel" or additive stand-ins for vocals and organs when a recorded instrument exists.
- A mix where every track is at the same loudness and equally dry: no front, no back, no layers.
