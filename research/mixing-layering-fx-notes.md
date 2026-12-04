# Mixing, layering and FX: what the reference taught, and what changed from v1 to v2

Addendum to `agent-music-research.md`, 8 November 2026, after the user judged the first loop "too flat" and supplied a
reference beat (UK garage x house type beat "DRIFT", decoded to `research/reference/drift.wav`) and a Music Workflow
Academy short ("HOW To UK Garage 2-Step Shuffle", 132 BPM).

## 1. What the reference measures (the agent's "ears")

All numbers from `engine/analyze.mjs` (per-bar averaged power spectrum, bands in dB relative to the bar's total).

| | sub 20-90 | bass 90-250 | lowMid 250-800 | mid 0.8-2.5k | high 2.5-8k | air 8k+ | centroid | side/mid |
|---|---|---|---|---|---|---|---|---|
| Reference (full bars) | -14.7 | -6.1 | -5.6 | -12.4 | -17.8 | -19.9 | 687 Hz | measured below |
| My v1 (acoustic samples, no FX) | -3 | -6 | -7 | -13 | -20 | -24 | 330 Hz | -11.3 dB |
| My v2 (909/808 + Reese + organ + FX) | see render table | | | | | | ~650 Hz | ~-10 dB |

Reading: v1 was sub-dominated (a 54 Hz designed kick plus a sine sub under every bass note) and dull (acoustic bass drum,
acoustic snare, felt-ish piano). The reference puts its weight in 90-800 Hz (Reese growl + organ body), keeps the sub
tight and short, and is bright but not harsh.

Dynamics: the reference alternates about 2.5 dB between odd and even bars (2-bar phrasing: the busier bar is louder) and
drops 5-12 dB in intro and breakdown. v1 varied by 1-2 dB per bar: that reads as "flat" even when every note is placed.

## 2. The canonical palette (from the short's grid, 16 steps)

| voice | steps | notes |
|---|---|---|
| 909 kick | 0, 10 | beat 1 and the "and" of 3 |
| 909 clap | 4, 12 | backbeat |
| 808 rim | 3, 7, 9, 13 | the skippy 2-step rim line, mostly on swung 16ths |
| 909 open hat | 2, 6, 10, 14 | every offbeat 8th, late |
| 808 maracas | all 16 | the shuffle carrier; accent the "a" of each beat |
| Reese bass | long on 0, short 3, 10, 13-15 | follows the kick, octave/5th skips |
| Organ stabs (Fm9) | 2, 5, 10, 13 | offbeat, short |
| Vocal stabs | 1, 4, 11, 14 | two pitches, alternating |

So "UK garage" is a drum-machine genre: synthesized 909/808 voices and synth bass, not orchestral samples. v1 used VCSL's
acoustic bass drum and snare, which is why it did not read as garage even with the right pattern.

## 3. Techniques researched and implemented in engine v2

- **Sidechain ducking** (bass and chords duck 3-7 dB on every kick onset, 4 ms attack, ~0.15 s release): implemented as a
  gain curve from the kick track's note times, so it is deterministic and needs no detector. A UK garage guide suggests
  ducking only below ~2 kHz; here the ducked tracks are the bass and chords, so the effect is the same ([Producer School](https://theproducerschool.com/blogs/featured-blogs/master-uk-garage-production-complete-guide-to-filthy-basslines-and-swing-drums), [Ben Rainey](https://www.benrainey.co.uk/blog/sidechain-compression-house-music), [mastering.com](https://mastering.com/sidechain-compression-guide/)).
- **Layering** (iZotope's click + body, body + crack + noise): the 909 clap is layered with a recorded clap 8 ms later, the
  909 closed hat with a recorded hat, ghost snare taps are recorded; organ stabs are doubled by piano on the colour chords;
  the sax hook is doubled by hard-sliced "chops" ([iZotope](https://www.izotope.com/en/learn/layering-drums-benefits-pitfalls-and-techniques.html), [Sample Focus snare](https://samplefocus.com/blog/6-snare-processing-techniques-every-producer-should-know/)).
- **Saturation on the drum bus** (tanh drive 1.3-1.6) and glue compression on the master (2.5:1, 12 ms / 140 ms), as in the
  Ableton walkthrough (saturator on the drum group, then Glue) ([Ableton](https://www.ableton.com/en/blog/freshly-chopped-program-modern-uk-beats-in-live/)).
- **Delay throws**: tempo-synced dotted-8th ping-pong delay (3 sixteenths, 38% feedback, band-limited 300 Hz-3.8 kHz) as a
  send; organ 0.3, vowel stabs 0.45, sax 0.4, chops 0.5, hats 0.1 (the "lower-velocity ghost hat" trick) ([Attack Magazine](https://www.attackmagazine.com/technique/beat-dissected/uk-garage/)).
- **Filter automation**: the organ's low-pass opens 900 Hz -> 16 kHz over the 4-bar intro, closes to 1.4 kHz in the
  breakdown and sweeps back up into the drop; the riser ends exactly on bar 13.
- **Width**: hats, piano, vowel stabs widened (mid/side 1.3-1.5), organ and sax get a 7-9 ms Haas spread; kick, bass and
  sub stay mono ([NI](https://blog.native-instruments.com/uk-garage-music/)).
- **Reese bass**: two band-limited saws 16 cents apart, resonant low-pass with a 700 -> 260 Hz envelope, soft clip, sine
  sub one octave below at -10 to -14 dB; mono, ducked by the kick ([Future Proof](https://futureproofmusicschool.com/blog/reese-bass-sound-design-everything-you-need-to-know), [Avid](https://www.avid.com/resource-center/how-to-make-a-reese-bass)).
- **Drawbar organ** (M1-style stabs): 9 sine partials with drawbar levels, 4 ms key click, light vibrato, 150-180 ms stabs
  rolled 4 ms per voice.
- **Vowel stabs**: detuned saws through three resonant band-passes at vowel formants (ah/oo/eh/oh), alternating per hit,
  as the synthesized stand-in for chopped vocal stabs (the CC0 libraries contain no vocals).
- **Section dynamics**: intro without kick/sub (bars 1-2) and filtered, breakdown without kick, drop 1.5 dB hotter with the
  open hat on the downbeat and tom fill into it.

## 4. Iteration log (numbers, since I cannot listen)

1. v2.0: palette switched; too bright (centroid 1257 Hz, high -12 vs -18) and sub still -9: hats/maracas/rims too hot, treble boost on the master.
2. v2.1: hats -5 dB, treble boost off, Reese +3.5 dB, organ/piano +2-3 dB: centroid 668, bass/lowMid within 1-3 dB; sub -3.9 (kick still 54 Hz, Reese saws at 55 Hz).
3. v2.2: Reese moved up an octave with the sub one octave below (`subOct: -1`), kick tuned to 70 Hz and shortened: sub -5.1, mid -9.7 (2.7 dB over), high -13.1 (4.7 dB over).
4. v2.3: kick 81 Hz / 0.14 s / -8 dB, Reese sub -14 dB, hats bus -3 dB and low-passed at 7.5 kHz, organ upper drawbars down, vowel stabs -2 dB. Final numbers in the render table of the delivery message.

The remaining gap is the sub band: a 128 kbps YouTube rip reference has less sub than a club master would, so matching it
exactly is not the goal; being within 5 dB with a tight, short kick is.

## 5. Ample Guitar M Lite (free VST) status

Ample Sound distributes AGM Lite v4 through Plugin Boutique, Best Service, Crypton and Hifimidi, all of which need a user
account, so the plugin has to be downloaded and installed by the user (installer ~270 MB plus the sample library).
What is ready on this machine: Python 3.12 with pedalboard 0.9.26 (loads VST3 instruments and renders them from MIDI
offline), `engine/vst-render.py`, `engine/vst.mjs` and the `vst` instrument type in the project format. Once the .vst3 is
in `C:\Program Files\Common Files\VST3`, a track with `{ "type": "vst", "plugin": "<path>" }` renders like any other.
