# Measured tunings

Real pitches measured with `analyze.mjs` (YIN or spectral peaks). Use as `[file, root, cents]` in a score's `samples` map.
Anything not listed: measure it first. Format: `file` -> real root, cents.

## VSCO 2 CE
**Brass staccato** (names one octave low)
- Trumpet `Sum_SHTrumpet_stac_A#3_v3_rr1` -> A#4 -1 · `..._D4_v3_rr1/rr2` -> D5 -6 · `..._F4_v3_rr1/rr2` -> F5 -7 · `..._A4_v3_rr1` -> A5 -14 · `..._A4_v2_rr1` -> A5 +17 · `..._C5_v2/v3_rr1` -> C6 -5 · `..._G3_v3_rr1` -> G4 +6 · `..._F3_v3_rr1` -> F4 -7
- F Horn `MOHorn_stac_A#1_v3_rr1` -> A#2 -1 · `..._F2_v3_rr1` -> F3 -1 · `..._F2_v2_rr1` -> F3 -7 · `..._A2_v2/v3_rr1` -> A3 -6 · `..._C3_v2_rr1` -> C4 -5 · `..._C3_v3_rr1` -> C4 +4 · `..._D4_v3_rr1` -> D5 +15 · `..._F4_v3_rr1` -> F5 -7
- Tenor Trombone `tenortbn_stac_A#1_v4_rr1` -> A#2 -9 · `..._A#2_v4_rr1` -> A#3 -1 · `..._D3_v4_rr1` -> D4 +5 · `..._F2_v3/v4_rr1` -> F3 -1 · `..._F3_v3/v4_rr1` -> F4 +6
- Tuba `Tuba3_stac_A#0_v2_rr1_Sum` -> A#1 -34 · `..._A#1_v2_rr1_Sum` -> A#2 -21 · `..._F1_v2_rr1_Sum` -> F2 +6 · `..._F2_v2_rr1_Sum` -> F3 -1 · `..._D2_v2_rr1_Sum` -> D3 -16

**Percussion**
- Timpani `Timpani2_Hit_v4_rr1_Sum` principal ~121 Hz -> B2 -30 (retune to Bb2 for a Bb hit) · `Timpani3_Hit_v4_rr1_Sum` ~144 Hz -> D3 -34
- Glock (names one octave low, the whole instrument ~12 c sharp) `glock_medium_G4` -> G5 +9 · `C5` -> C6 +12 · `G5` -> G6 +12 · `C6` -> C7 +16 · `G6` -> G7 +15 · `C7` -> C8 +24
- Marimba `Marimba_hit_Outrigger_<n>_loud_01`: F3 -> F4 +6 · C4 -> C5 +14 · G4 -> G5 +6 · B4 -> B5 -14 · F5 -> F6 +18 · G2 -> G3 0 · B2 -> B3 +3
- Xylo `Xylo_Medium_<n>_ff_01_far`: C5 -> C6 -5 · G5 -> G6 +17 · C6 -> C7 -5 · G6 -> G7 +20
- Slit drum `slitdrum1_mp_1` ~F#2 -7 (retune to G2 for a soft wooden thump) · `slitdrum1_ppp_1` ~G2 -29 · `slitdrum3_mp_1` ~D4 +5
- Untuned, trim matters: `bdrum_fff_1` (80 ms lead silence), `crash_hit_ff_tight` (113 ms), `triangle1_hit_mp` (90 ms), `cabasa_3`, `shake1`, `Tumba-HitN_v2_rr1_Sum`

**Strings / woodwinds**
- Violin section pizz `VlnEns_Pizz_<n>_v2_rr1`: A3 -> A4 +1 · C4 -> C5 -5 · E4 -> E5 -5 · D5 -> D6 -6 · G4 -> G5 +6 · D3 -> D4 -6
- Cello pizz `pizzT_G1_v2_RR1` -> G2 -8 · `pizzT_D2_v2_RR1` -> D3 -27 · `pizzT_G3_v2_RR1` -> G4 -22 · `pizzT_F2_v2_RR1` -> F3 +11 · `pizzT_A2_v2_RR1` -> A3 +16 · `pizzT_C3_v2_RR1` -> C4 +2 (YIN reads low pizz an octave low - use peaks)
- Clarinet staccato `DCClar_stac_<n>_v3_rr1_sum` (note the `_sum`): A#3 -> A#4 -17 · D4 -> D5 -27 · F4 -> F5 -7 · F3 -> F4 -32
- Harp (**real pitch names**) `KSHarp_<n>_mf`: G3 -1 · B3 -6 · D4 -16 · F4 -7 · A4 -14 · C5 -5 · E5 -5 · G5 +6 · B5 -14 · D6 -6
- Flute `LDFlute_stac_A3_v2_rr1` -> A4 +1 · `stac_C4_v3_rr1` -> C5 +14 · `stac_C4_v2_rr1` -> C5 -5 · `stac_E4_v2_rr1` -> E5 -5 · `susvib_A4_v1_1` -> A5 +17 · `susvib_E4_v1_1` -> E5 -5

## VCSL
- Wine glasses `glass1_D#4_Slow_1_Main` -> D#5 +30 · `glass2_F#4_Slow_1_Main` -> F#5 -10 · `glass3_A#4_Slow_1_Main` -> A#5 +45 (a ready B maj7 colour: D# F# A#)
- Vibraphone soft `Vibes_soft_<n>_v1_rr1_Main`: B3 -> B4 +3 · D4 -> D5 -6 · F4 -> F5 -7 · A4 -> A5 -14 · C5 -> C6 -5 · E5 -> E6 +19
- Vibraphone bowed `Vibes_bowed_A2_rr1_Main` -> A3 0 · `..._G3_..` -> G4 -8 · `..._D4_..` -> D5 -6 · `..._A4_..` -> A5 -14 (onsets 0.2-0.9 s: slow swell)
- Grand piano Kawai `GPiano_sus_<n>_v1_rr1_Player` (very soft): A1 -> A2 -8 · A#2 -> A#3 -8 · F#4 -> F#5 0 · A#4 -> A#5 0 · C5 -> C6 -1 · F#3 -> F#4 -4
- Hand chimes `sus_F#4_r01_main` -> F#5 +5 · `sus_F#5_r01_main` -> F#6 +1 · `sus_A#3_r01_main` -> A#4 -1 · `sus_A#5_r01_main` -> A#6 -17
- Kalimba Kenya `Mbira6_Normal_MainSpirit_<n>_vl3_rr2` (B pentatonic + A): B2_k8 -> B3 -7 · B3_k12 -> B4 +18 · C#3_k7 -> C#4 +18 · C#4_k2 -> C#5 +21 · D#3_k9 -> D#4 -12 · D#4_k13 -> D#5 +27 · F#3_k10 -> F#4 +5 · F#4_k14 -> F#5 +35 · G#3_k4 -> G#4 +24 · A4_k1 -> A5 -36 (B4_k15 measures B4, not B5 - avoid)
- Marimba `Marimba_hit_Outrigger_<n>_med_01` same roots as the VSCO loud set: B2 -> B3 -6 · F3 -> F4 -7 · C4 -> C5 +14 · G4 -> G5 +6 · B4 -> B5 -14 · F5 -> F6 +18 · G2 -> G3 +6
- Envelope timing: `BellTree_Stroke_1_Mid` peaks ~1.25 s after its trimmed start (start it 1.2 s before the hit) · `windchimes_fastAsc1` peaks ~0.3 s in (perfect for a quick run-up sweep) · `windchimes_asc1` peaks ~1.35 s · `OceanDrum_Sus_2_Mid` 22 s wash
- VCSL Hand chimes (2026-11-08, peaks): `sus_C4` -> C5 -1 · `sus_C5` -> C6 +1 · `sus_C6` -> C7 -2 · `sus_E4` -> E5 +2 · `sus_F#3` -> F#4 +14 · `sus_A#3` -> A#4 +3 · `sus_F#5` -> F#6 +1
- VSCO harp extra (pitch): `KSHarp_F2_mf` F2 -7 · `KSHarp_G3_mf` G3 -1 · `KSHarp_B3_mf` B3 -6 · `KSHarp_C3_mf` measures G4 +6 (bad file, avoid)
- Envelopes: `sleighbell1_hit_1` / `_hit_loud_1` peak ~50 ms after the trimmed attack (start 30 ms early) · `sleighbell1_shake1` loud from 0, no swell (5.2 s)
