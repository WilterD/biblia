"""Render the Spanish cast locally. Requires piper-tts 1.9.2, FFmpeg and Piper voice files."""
import argparse
from encode import encode
import json
import re
import subprocess
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.config import PiperConfig

CAST = {
    "Narradora": ("es_AR-daniela-high", 0, 1.02),
    "Dios": ("es_ES-carlfm-medium", 0, 1.15),
    "Job": ("es_MX-ald-medium", 0, 1.07),
    "Elifaz": ("es_ES-sharvard-medium", 0, 1.02),
    "Bildad": ("es_ES-davefx-medium", 0, 1.0),
    "Zofar": ("es_ES-davefx-medium", 0, .98),
    "Eliú": ("es_ES-davefx-medium", 0, .91),
    "Esposa": ("es_MX-claude-high", 0, 1.02),
    "Mensajero": ("es_ES-carlfm-medium", 0, .90),
    "Satanás": ("es_ES-sharvard-medium", 0, 1.13),
}
RATE = 22050


@lru_cache(maxsize=6)
def load(directory, model):
    path = directory / (model+".onnx")
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return PiperVoice(session=ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"]),
                      config=PiperConfig.from_dict(json.loads(Path(str(path)+".json").read_text())))


def render(directory, i, lines):
    sound = bytearray()
    cues = []
    for verse, speaker, line in lines:
        model, actor, pace = CAST[speaker]
        voice = load(directory, model)
        assert voice.config.sample_rate == RATE
        config = SynthesisConfig(speaker_id=actor, length_scale=pace, noise_scale=.52, noise_w_scale=.42)
        for phrase in re.split(r'(?<=[.!?])\s+(?=[^”])', line):
            phrase = phrase.strip()
            if not phrase:
                continue
            start = len(sound)/(RATE*2)
            for chunk in voice.synthesize(re.sub(r"\b[A-ZÁÉÍÓÚÑ]{2,}\b",lambda m:m[0].capitalize(),phrase), config):
                sound.extend(chunk.audio_int16_bytes)
            end = len(sound)/(RATE*2)
            if end <= start:
                raise ValueError(phrase)
            cues.append([round(start,3),round(end,3),speaker,phrase,verse])
            pause = .85 if phrase.endswith("muerto.") else .28 if phrase.endswith("?") else .19
            sound.extend(bytes(2*int(RATE*pause)))
    pcm = subprocess.check_output(["ffmpeg","-loglevel","error","-f","s16le","-ar",str(RATE),
        "-ac","1","-i","pipe:","-af","highpass=f=65,loudnorm=I=-18:TP=-2:LRA=9",
        "-ar",str(RATE),"-f","s16le","pipe:"],input=sound)
    Path("Intermediate/Dialogue").mkdir(parents=True,exist_ok=True)
    with wave.open(f"Intermediate/Dialogue/Line{i}.wav","wb") as out:
        out.setparams((1,2,RATE,0,"NONE",""))
        out.writeframes(pcm)
    samples = np.frombuffer(pcm,dtype="<i2").astype(float)
    rms = np.sqrt(np.mean(np.square(samples[:len(samples)//882*882].reshape(-1,882)),axis=1))
    track=dict(cues=cues, mouth=np.clip(rms/16,0,255).astype(int).tolist())
    encode(i)
    # Saved per chapter so an interrupted run can be resumed with --only.
    Path(f"Intermediate/Dialogue/Line{i}.json").write_text(json.dumps(track,ensure_ascii=False))
    print("done",i+1,flush=True)
    return track


if __name__ == "__main__":
    import os
    from concurrent.futures import ProcessPoolExecutor
    parser = argparse.ArgumentParser()
    parser.add_argument("models", type=Path)
    parser.add_argument("--only", type=int, nargs="*", help="chapter numbers to render (default: all)")
    args = parser.parse_args()
    chapters=json.loads(Path("Tools/turns.json").read_text())
    picked=[n-1 for n in args.only] if args.only else range(len(chapters))
    with ProcessPoolExecutor(max_workers=int(os.environ.get("PIPER_WORKERS", "4"))) as pool:
        for job in [pool.submit(render,args.models,i,chapters[i]) for i in picked]:
            job.result()
    tracks=[json.loads(Path(f"Intermediate/Dialogue/Line{i}.json").read_text()) for i in range(len(chapters))]
    Path("Web/tracks.json").write_text(json.dumps(tracks,ensure_ascii=False))
