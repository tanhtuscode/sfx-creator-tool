# Render an instrument plugin offline from a note list.
#   python engine/vst-render.py <job.json>
# job.json: { "plugin": "C:/.../Something.vst3" | ".dll", "host": "auto"|"pedalboard"|"dawdreamer", "sampleRate": 48000,
#             "seconds": 12.0, "notes": [ { "midi": 60, "t": 0.5, "len": 0.4, "vel": 100, "ch": 0 } ],
#             "params": { "name": value }, "preset": null, "out": "D:/.../track.wav" }
# Hosts: pedalboard (Spotify) for VST3/AU; dawdreamer for VST2 (.dll) and VST3. Prints one JSON line.
import json, sys, os

def render_pedalboard(job, sr, msgs_fn):
    import numpy as np
    from pedalboard import load_plugin
    from pedalboard.io import AudioFile
    from mido import Message
    plugin = load_plugin(job["plugin"])
    if not getattr(plugin, "is_instrument", False):
        return {"ok": False, "error": "plugin is not an instrument"}
    if job.get("preset"):
        plugin.load_preset(job["preset"])
    for k, v in (job.get("params") or {}).items():
        try:
            setattr(plugin, k, v)
        except Exception as e:
            sys.stderr.write(f"param {k}: {e}\n")
    msgs = []
    for n in job["notes"]:
        t = max(0.0, float(n["t"]))
        msgs.append(Message("note_on", note=int(n["midi"]), velocity=int(max(1, min(127, n.get("vel", 100)))), channel=int(n.get("ch", 0)), time=t))
        msgs.append(Message("note_off", note=int(n["midi"]), velocity=0, channel=int(n.get("ch", 0)), time=t + max(0.01, float(n.get("len", 0.25)))))
    msgs.sort(key=lambda m: m.time)
    audio = np.asarray(plugin(msgs, duration=float(job["seconds"]), sample_rate=sr), dtype=np.float32)
    if audio.ndim == 1:
        audio = audio[None, :]
    with AudioFile(job["out"], "w", samplerate=sr, num_channels=audio.shape[0]) as f:
        f.write(audio)
    names = [p for p in dir(plugin) if not p.startswith("_")][:80]
    return {"ok": True, "host": "pedalboard", "frames": int(audio.shape[1]), "channels": int(audio.shape[0]), "params": names}

def render_dawdreamer(job, sr):
    import numpy as np
    import dawdreamer as daw
    from scipy.io import wavfile
    engine = daw.RenderEngine(sr, 512)
    synth = engine.make_plugin_processor("synth", job["plugin"])
    if job.get("preset"):
        try:
            if job["preset"].lower().endswith(".fxp"):
                synth.load_preset(job["preset"])
            else:
                synth.load_state(job["preset"])
        except Exception as e:
            sys.stderr.write(f"preset: {e}\n")
    desc = synth.get_plugin_parameters_description()
    by_name = {d["name"]: d["index"] for d in desc}
    for k, v in (job.get("params") or {}).items():
        idx = by_name.get(k, k if isinstance(k, int) else None)
        if idx is None:
            sys.stderr.write(f"param {k}: not found\n")
            continue
        synth.set_parameter(int(idx), float(v))
    for n in job["notes"]:
        synth.add_midi_note(int(n["midi"]), int(max(1, min(127, n.get("vel", 100)))), max(0.0, float(n["t"])), max(0.01, float(n.get("len", 0.25))))
    engine.load_graph([(synth, [])])
    engine.render(float(job["seconds"]))
    audio = np.asarray(engine.get_audio(), dtype=np.float32)  # (channels, frames)
    if audio.ndim == 1:
        audio = audio[None, :]
    wavfile.write(job["out"], sr, np.ascontiguousarray(audio.T))
    return {"ok": True, "host": "dawdreamer", "frames": int(audio.shape[1]), "channels": int(audio.shape[0]), "params": [d["name"] for d in desc][:120]}

def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    sr = int(job.get("sampleRate", 48000))
    host = job.get("host") or "auto"
    ext = os.path.splitext(job["plugin"])[1].lower()
    if host == "auto":
        host = "pedalboard" if ext == ".vst3" else "dawdreamer"
    try:
        res = render_pedalboard(job, sr, None) if host == "pedalboard" else render_dawdreamer(job, sr)
    except Exception as e:
        res = {"ok": False, "host": host, "error": f"{type(e).__name__}: {e}"}
    print(json.dumps(res))

if __name__ == "__main__":
    main()
