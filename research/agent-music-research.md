# How an AI agent can "read" sound and compose music that sounds composed

Research notes for the SoundToolCreator project, 8 November 2026. Part 2, on mixing, layering and FX against the user's
reference track, is in `mixing-layering-fx-notes.md`. Sources are listed at the end; claims that come from a single vendor blog or a preprint are marked as such.

## 1. The question

Can a text-first coding agent (Claude Code, an MCP client, etc.) perceive audio well enough to compose, review and fix music, and what makes agent-made music sound "composed" rather than "generated"?

Short answer from the literature and from practice:

1. Models hear through spectrograms already. Every mainstream audio LLM turns the waveform into a mel spectrogram first, and vision LLMs can read a spectrogram image directly with usable accuracy. So "sound wave images" are not a workaround, they are the native representation.
2. A text-only agent does not need to hear to work well. It needs a tight loop of render -> measure (numbers) -> look (waveform + log spectrogram image) -> listen-by-proxy (CLAP/AudioSet tagger) -> edit a symbolic score. Every published agent system that works well is symbolic-first.
3. "Generated" sound comes from four fixable things: quantised timing, flat velocity, dry General-MIDI timbres, and bar-to-bar repetition. The fixes are per-note timing and level control, real multi-layer recorded samples, role-based (not random) humanisation and sections that change every bar.

## 2. How models actually perceive audio

### 2.1 Audio-native LLMs read mel spectrograms

- Qwen-Audio pairs a Whisper-large-v2 encoder with a 7B LLM. Whisper turns audio into an 80-channel mel spectrogram and pools it so each token covers about 40 ms. Qwen2-Audio moved to Whisper-large-v3 (128 mel bins, 25 ms window, 10 ms hop, stride-2 pooling), still about one token per 40 ms, so roughly 25 tokens per second of audio ([Qwen-Audio overview](https://www.emergentmind.com/topics/qwen-audio), [arXiv 2407.10759](https://arxiv.org/html/2407.10759v1)).
- Token budget matters: 25 tokens/s means an hour of audio is around 90,000 tokens, so an agent should analyse sections, not whole songs ([OmniVinci](https://arxiv.org/pdf/2510.15870)).
- Mel-LLM (2026 preprint, Microsoft Research): an LLM can read mel-spectrogram patches straight through a linear projection with no audio encoder at all. It helps paralinguistic and non-speech acoustic tasks; knowledge-heavy spoken QA still favours encoder-based systems ([arXiv 2606.10231](https://arxiv.org/html/2606.10231v3), [MSR page](https://www.microsoft.com/en-us/research/publication/llm-can-read-spectrogram-encoder-free-speech-language-modeling/)).
- The foundation-model survey for music understanding summarises the same picture: spectrogram front-ends (mel, CQT) or neural codec tokens, then a language model ([arXiv 2409.09601](https://arxiv.org/pdf/2409.09601)).

### 2.2 Vision LLMs can read spectrogram images

- "Vision Language Models Are Few-Shot Audio Spectrogram Classifiers" (2024): GPT-4o given spectrogram images did zero- and few-shot audio classification, beat the commercial audio-input multimodal models of the time, and on some tasks beat human experts ([arXiv 2411.12058](https://arxiv.org/pdf/2411.12058)).
- There is no 2025-2026 peer-reviewed benchmark of vision models on full music tracks (tempo, key, instrumentation, structure). Treat music-level reading as practical but unmeasured. A 2026 study of hallucination in audio-language models shows they do hallucinate on music specifically, so a verifying measurement layer is needed ([arXiv 2609.20195](https://arxiv.org/pdf/2609.20195)).

### 2.3 What that means for a coding agent

The agent in this project (Claude Code) has image input but no audio input. The reliable channel is therefore:

| Channel | What the agent gets | What it catches |
|---|---|---|
| Waveform + log spectrogram PNG | one image per render | hits on/off the grid, missing bass, hard cut-offs, sweeps that smear a hit, a section that deflates, a loop seam |
| Loudness numbers | integrated and short-term LUFS, true peak, per-bar RMS | over-limiting, section balance, seam level jump |
| Pitch/onset analysis of samples | YIN pitch, spectral peaks, envelope | wrong-octave sample names, detuned samples, slow attacks |
| CLAP / AudioSet tagger (Earshot) | tags, text-audio similarity, event timing, JSON | "does this read as garage / piano / sax", event placement |
| The symbolic score itself | every note with time, level, pan, send | the only place a fix is exact |

Earshot (MIT, 2026) is the closest existing tool: a CPU-only CLI, Python API and MCP server that runs CLAP plus an AudioSet tagger (1.1-1.4 GB of models), returns calibrated tags and raw measurements, and has a `forge` loop where an agent writes synthesis recipes and a critic refines them. Its authors state it does not judge taste, licensing, speech or anything above 14 kHz ([GitHub wiki](https://github.com/Leonxlnx/earshot/wiki), [AlphaSignal](https://alphasignal.ai/news/earshot-gives-coding-agents-an-open-source-audio-feedback-loop), [Menon Lab](https://themenonlab.blog/blog/earshot-ears-for-coding-agents-audio-mcp/)).

CLAP similarity is also the standard automatic metric in text-to-music papers, and prompt-refinement loops steered by CLAP scores do raise both CLAP and human preference ([arXiv 2311.00897](https://arxiv.org/pdf/2311.00897), [InspireMusic clap_score](https://huggingface.co/spaces/ToddLLM/InspireMusic/blob/main/inspiremusic/metrics/clap_score.py)).

## 3. Why generated music sounds generated, and what fixes it

### 3.1 Evidence

- MIDI-GPT (2025) treats velocity (dynamics) and micro-timing as the two components of expressive interpretation and adds dedicated velocity tokens and a finer timing grid; earlier expressive models could not do multitrack ([arXiv 2501.17011](https://arxiv.org/pdf/2501.17011)).
- Expressive performance rendering is now a research field with blind listening tests: PianoFlow (SyMuPe, ACM MM 2025) won 67% of pairwise comparisons ([arXiv 2511.03425](https://arxiv.org/html/2511.03425v1)); the CFE+P transformer (IEEE TAI 2024) predicts note-level dynamics, micro-timing, tempo and pedal and beat the humanise functions of Logic Pro and Ableton Live in two listening studies ([White Rose](https://eprints.whiterose.ac.uk/id/eprint/217634)); a diffusion renderer measured asynchrony and articulation objectively ([arXiv 2406.14850](https://arxiv.org/pdf/2406.14850)).
- Symbolic-first beats audio-first on compositional quality: YuE2 writes a readable score, then expands it to audio; experts preferred symbolic planning over none 49.3% to 34.6%, and its best-of-8 output beat Suno v4.5 in the authors' own tests (unverified, authors' numbers) ([hyper.ai summary of 2609.33757](https://hyper.ai/fr/papers/2609.33757)). ComposerX used multi-agent LLMs to write polyphonic symbolic music and reports better output than single-agent or specialised models ([arXiv 2404.18081](https://arxiv.org/pdf/2404.18081), [ISMIR 2024](https://ismir2024program.ismir.net/poster_237.html)).
- Practitioner consensus (blog level, not peer reviewed): random jitter is a weak fix because it breaks groove and ensemble lock; humanisation must follow the musical role (who plays late, what gets accented) and the genre's groove ([Jack Righteous guide](https://jackrighteous.com/blogs/music-creation-process-guide/midi-virtual-instruments-humanization-ai-music)); the DEV write-up reaches the "on-grid, uniform velocity = robotic" diagnosis then applies random offsets ([DEV](https://dev.to/kokis_jorge_f43c7beb9b951/stop-clicking-midi-notes-automating-creative-block-with-python-ai-8ff)); HumanizeBot is an open MIDI humaniser for generator output ([HF](https://huggingface.co/spaces/FILMITO/HumanizeBot/blob/main/README.md)).

### 3.2 The rules this project adopts (confirmed by the sample built alongside this report)

1. Every note is placed on purpose, with its own time, level, pan and reverb send. No dice. A hash-keyed fingerprint (+-4 ms, +-0.8 dB per event) gives performance texture while every render stays identical.
2. Each player has a fixed place against the grid: bass slightly early, kick on, snare +3 ms, clap +9 ms, hats +6 ms, chords +8 ms, sax +18 ms (laid back). Chords are rolled 4-20 ms.
3. Dynamics are shaped per phrase: landing notes loudest, pickups about 3 dB under, hats accented on the off-8ths, ghost notes 12 dB under the backbeat.
4. Timbres are real recordings with velocity layers (CC0 VCSL and VSCO 2 CE) plus designed layers (sine sub, thump, riser) only as seasoning. Sample names are not trusted: real pitch is measured first (sax and piano names sit one octave low, TX81Z FM piano names are real, clavisynth names sit two octaves low).
5. No two bars share the same drum, bass and comping pattern; sections have a role (groove in, hook, breakdown, drop) and a loop turnaround that resolves harmonically into bar 1.
6. Sweeps end exactly on the hit; sustained samples are cut with a release; short notes come from short samples.
7. Every render is checked by numbers (LUFS, peak, per-bar RMS, seam jump) and by image before it is shown.

## 4. Agent-to-DAW bridges that exist today

| DAW | Projects | How | Limit |
|---|---|---|---|
| Ableton Live | ableton-mcp, LivePilot (2,400+ stars across four implementations) | Python server + Remote Script inside Live | agent does not hear the mix |
| REAPER | several | python-reapy distant API, or a Lua bridge inside REAPER | same |
| Bitwig | WeModulate bitwig-mcp-server, fabb/WigAI | OSC via DrivenByMoss (Bitwig 5.2+), controller extension | README calls it work in progress |
| FL Studio | Calvinw/fl-studio-mcp | queues notes, a keystroke triggers a piano-roll script | one-way, clumsy |
| File level | Doseedo hosted MCP | converts and edits .flp/.als/.dawproject | does not touch a running DAW |

Sources: [chatmu DAW MCP comparison](https://chatmu.io/blog/daw-mcp-servers-hear-your-mix), [chatmu MCP music guide](https://chatmu.io/blog/mcp-music-industry-complete-guide-2026), [monody.ai](https://monody.ai/blog/claude-for-music-production), [Doseedo Bitwig](https://doseedo.com/guides/bitwig-mcp-server), [Doseedo FL](https://doseedo.com/guides/fl-studio-mcp-server), [Doseedo converter](https://doseedo.com/guides/daw-project-converter-mcp), [ChatForest](https://chatforest.com/guides/mcp-music-audio-production/).

The common gap, named in the comparison itself: none of these give the agent ears, and most expose only "add clip / set parameter" style control, so the agent is reduced to semi-instrument MIDI pushing. That is the gap SoundToolCreator fills: a DAW-shaped editor whose project format is a per-note expressive score, an offline sampler renderer, and an MCP server that returns numbers and images from every render.

Browser DAW building blocks checked: ACE-Step DAW (Tone.js + React, stem/sample/sequencer/piano-roll tracks), artiphishle/daw, Tonnetz Pro (vanilla JS, piano roll, WAV export). None has an offline Node renderer or an agent bridge, so the editor here is written from scratch on canvas and Web Audio with the same JSON score the renderer and the MCP server use ([ACE-Step DAW](https://ace-step.github.io/ACE-Step-DAW), [artiphishle/daw](https://www.Github.com/artiphishle/daw), [Tonnetz Pro](https://cyberchriz.github.io/musictools/)).

## 5. UK Garage: the production rules used for the sample

- Tempo 130-135 BPM, 132 is the usual starting point ([Native Instruments](https://blog.native-instruments.com/uk-garage-music/), [MusicRadar](https://www.musicradar.com/how-to/uk-garage-tutorial), [Orphiq](https://orphiq.com/resources/what-is-uk-garage)).
- 2-step drums: kick on beat 1 and halfway through beat 3 (16th slots 0 and 10), snare on 2 and 4, no four-on-the-floor; extra kicks on the "a" of 2 or a pickup on slot 15 for variation ([NI](https://blog.native-instruments.com/uk-garage-music/), [Attack Magazine beat dissected](https://www.attackmagazine.com/technique/beat-dissected/uk-garage/)).
- Shuffle: 16th-note swing 50-60% (MusicRadar), 55-65% (BeatKey), MPC swing 68/69 (Attack); hats deliberately placed late, "slightly after the eighth and tenth 16th" (NI). The sample uses 58% plus a per-player lag ([MusicRadar](https://www.musicradar.com/how-to/uk-garage-tutorial), [BeatKey](https://beatkey.pages.dev/how-to-make-uk-garage-music), [Elektronauts](https://www.elektronauts.com/t/uk-garage-2step-drum-patterns-fx/50529)).
- Ghost notes, rimshots, triplet skips and open hats keep it from sounding mechanical ([The Producer School](https://theproducerschool.com/blogs/featured-blogs/how-to-program-uk-garage-drums-complete-guide-for-producers)).
- Bass: a sub that mirrors the kick, plus a warped or sweeping layer (speed garage), or sampled organ in bassline/organ tracks; pitched-down vocals were a classic bass source ([Wikipedia speed garage](https://en.wikipedia.org/wiki/Speed_garage), [Wikipedia bassline](https://en.Wikipedia.com/wiki/Bassline_house), [undrgrnd sounds](https://undrgrndsounds.com/blogs/news/how-to-produce-speed-garage-the-complete-production-guide)).
- Chopped, time-sliced vocal samples (Todd Edwards influence) and 90s house piano/organ stabs ([Sample Focus](https://samplefocus.com/blog/how-to-produce-uk-garage-music), [NI](https://blog.native-instruments.com/uk-garage-music/)). The CC0 libraries have no vocals, so the sample uses a tenor sax for the hook and hard-sliced sax slices for the chop effect.

## 6. Design conclusions for SoundToolCreator

1. Project format = expressive score: tempo, swing, per-track lag, per-note `{bar, step, note, vel(dB), ms, len, pan, send}`, drum/bass/comp patterns per bar, sections. The editor, the renderer and the MCP server all read and write the same JSON.
2. Renderer = offline sampler in Node (48 kHz, cubic interpolation, envelopes, convolution reverb, loop wrap, loudness-matched mastering via ffmpeg) so the agent gets deterministic WAV/OGG plus a waveform/spectrogram PNG every time.
3. MCP tools return perception, not just success: `render` returns LUFS, peak, per-bar RMS, seam jump and the preview image path; `analyze_audio` returns onsets, bar loudness, spectral centroid per bar and band energy; `measure_sample` returns real pitch and envelope.
4. Instrument sources = the CC0 libraries (VCSL, VSCO 2 CE) fetched per file, with measured tunings cached, so the agent composes with real recorded instruments instead of one GM synth.
5. The editor is for the human: arrangement timeline, piano roll with per-note dB/ms/pan, mixer, and the render's waveform + spectrogram so a person and an agent look at the same picture.

## Sources

- https://www.microsoft.com/en-us/research/publication/llm-can-read-spectrogram-encoder-free-speech-language-modeling/
- https://arxiv.org/html/2606.10231v3
- https://arxiv.org/pdf/2411.12058
- https://arxiv.org/pdf/2609.20195
- https://arxiv.org/pdf/2409.09601
- https://www.emergentmind.com/topics/qwen-audio
- https://arxiv.org/html/2407.10759v1
- https://arxiv.org/pdf/2510.15870
- https://arxiv.org/pdf/2501.17011
- https://arxiv.org/html/2511.03425v1
- https://eprints.whiterose.ac.uk/id/eprint/217634
- https://arxiv.org/pdf/2406.14850
- https://hyper.ai/fr/papers/2609.33757
- https://arxiv.org/pdf/2404.18081
- https://ismir2024program.ismir.net/poster_237.html
- https://jackrighteous.com/blogs/music-creation-process-guide/midi-virtual-instruments-humanization-ai-music
- https://dev.to/kokis_jorge_f43c7beb9b951/stop-clicking-midi-notes-automating-creative-block-with-python-ai-8ff
- https://huggingface.co/spaces/FILMITO/HumanizeBot/blob/main/README.md
- https://github.com/Leonxlnx/earshot/wiki
- https://alphasignal.ai/news/earshot-gives-coding-agents-an-open-source-audio-feedback-loop
- https://themenonlab.blog/blog/earshot-ears-for-coding-agents-audio-mcp/
- https://arxiv.org/pdf/2311.00897
- https://huggingface.co/spaces/ToddLLM/InspireMusic/blob/main/inspiremusic/metrics/clap_score.py
- https://chatmu.io/blog/daw-mcp-servers-hear-your-mix
- https://chatmu.io/blog/mcp-music-industry-complete-guide-2026
- https://monody.ai/blog/claude-for-music-production
- https://doseedo.com/guides/bitwig-mcp-server
- https://doseedo.com/guides/fl-studio-mcp-server
- https://doseedo.com/guides/daw-project-converter-mcp
- https://chatforest.com/guides/mcp-music-audio-production/
- https://ace-step.github.io/ACE-Step-DAW
- https://www.Github.com/artiphishle/daw
- https://cyberchriz.github.io/musictools/
- https://blog.native-instruments.com/uk-garage-music/
- https://www.musicradar.com/how-to/uk-garage-tutorial
- https://orphiq.com/resources/what-is-uk-garage
- https://www.attackmagazine.com/technique/beat-dissected/uk-garage/
- https://beatkey.pages.dev/how-to-make-uk-garage-music
- https://www.elektronauts.com/t/uk-garage-2step-drum-patterns-fx/50529
- https://theproducerschool.com/blogs/featured-blogs/how-to-program-uk-garage-drums-complete-guide-for-producers
- https://en.wikipedia.org/wiki/Speed_garage
- https://en.Wikipedia.com/wiki/Bassline_house
- https://undrgrndsounds.com/blogs/news/how-to-produce-speed-garage-the-complete-production-guide
- https://samplefocus.com/blog/how-to-produce-uk-garage-music
