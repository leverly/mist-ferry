"""Optional offline voice render. Pass the Kokoro model directory as the first argument."""
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from kokoro_onnx import Kokoro
import numpy as np


folder = Path(sys.argv[1])
model = Kokoro(folder / "kokoro-v1.0.onnx", folder / "voices-v1.0.bin")
cast = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import { cast } from './cast.js'; console.log(JSON.stringify(cast))"
]))
episode = len(sys.argv) > 2 and sys.argv[2] == "sea"
lines = json.loads(subprocess.check_output(["node", "sea-lines.mjs" if episode else "voice-lines.mjs"]))
cache = folder / "clips"
cache.mkdir(exist_ok=True)
bank = {}
for actor, text in lines:
    voice = cast[actor]["voice"]
    speed = cast[actor]["speed"]
    phrase = text.replace("’","'").replace("…","... ")
    if phrase.endswith("!"):
        speed += .035
    if "dropped" in phrase or "Five more" in phrase:
        speed -= .07
    hashed = hashlib.sha256(f"{voice}|{speed}|{phrase}".encode()).hexdigest()
    clip = cache / (hashed + ".mp3")
    if not clip.exists():
        samples, rate = model.create(phrase, voice=voice, speed=speed,
                                     lang="en-gb" if voice.startswith("b") else "en-us")
        assert np.isfinite(samples).all() and np.max(abs(samples)) > .01
        subprocess.run(["ffmpeg","-loglevel","error","-f","f32le","-ar",str(rate),"-ac","1",
                        "-i","pipe:0","-af","highpass=f=75,loudnorm=I=-17:TP=-2:LRA=9",
                        "-ar","24000","-c:a","libmp3lame","-b:a","72k",str(clip)],
                       input=samples.astype("float32").tobytes(),check=True)
    bank.setdefault(actor,{})[text] = base64.b64encode(clip.read_bytes()).decode()
    print(actor, text, flush=True)
Path("sea-voices.js" if episode else "voices.js").write_text("export default " + json.dumps(bank,ensure_ascii=False) + "\n")
