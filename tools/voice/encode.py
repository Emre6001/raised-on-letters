"""Trims the raw recordings, evens out their loudness, saves MP3 files for the game
and writes each line's length into content/intro.json. Run after record.mjs."""

import json
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "content" / "intro.json"
OUT = ROOT / "public" / "voice"
LOUDNESS = 0.09  # root mean square of the spoken parts

script = json.loads(SCRIPT.read_text(encoding="utf8"))
OUT.mkdir(parents=True, exist_ok=True)
for line in script["lines"]:
    raw = ROOT / "tools" / "voice" / "raw" / script["voice"] / f"{line['id']}.wav"
    sound, rate = sf.read(raw, dtype="float32")
    sound = sound if sound.ndim == 1 else sound.mean(axis=1)
    heard = np.flatnonzero(np.abs(sound) > 0.012)
    pad = int(rate * 0.06)
    sound = sound[max(0, heard[0] - pad) : heard[-1] + pad * 3]
    spoken = sound[np.abs(sound) > 0.02]
    sound = sound * (LOUDNESS / np.sqrt(np.mean(spoken**2)))
    peak = np.abs(sound).max()
    sound = sound * min(1, 0.95 / peak)
    fade = np.linspace(0, 1, int(rate * 0.02))
    sound[: len(fade)] *= fade
    sound[-len(fade) :] *= fade[::-1]
    sf.write(OUT / f"{line['id']}.mp3", sound, rate, format="MP3")
    line["seconds"] = round(len(sound) / rate, 2)
    size = (OUT / f"{line['id']}.mp3").stat().st_size
    print(f"{line['id']:8} {line['seconds']:5} s  {size // 1024:4} KB  peak {np.abs(sound).max():.2f}")
SCRIPT.write_text(json.dumps(script, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
