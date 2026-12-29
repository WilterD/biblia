"""Encode a chapter with the same start time as the original PCM."""
from pathlib import Path
import subprocess


def encode(i):
    src = Path("Intermediate/Dialogue") / f"Line{i}.wav"
    dest = Path("Web") / f"Line{i}.mp3"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src),
                    "-codec:a", "libmp3lame", "-b:a", "80k", str(dest)], check=True)
