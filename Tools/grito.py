"""The cry of Judges 1:6 with the Piper voice of Adoni-bezec: python3 Tools/grito.py /path/to/piper/models -> Web/Grito.mp3

A spoken vowel is too short and too calm. Its steadiest part is stretched period by period, the pitch climbs and breaks,
and the wave is driven until it sounds hoarse.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

from voices import RATE, SynthesisConfig, load

LONG = 2.7


def f0(x):
    """Pitch and strength of the voice in a window of 46 ms"""
    x = x - x.mean()
    c = np.correlate(x, x, "full")[len(x) - 1:]
    lo, hi = RATE // 600, RATE // 65
    k = lo + int(np.argmax(c[lo:hi]))
    return RATE / k, float(c[k] / (c[0] + 1e-9))


def vowel(models):
    engine, best = load(Path(models), "es_ES-carlfm-medium"), None
    for words in ("¡Aaaah!", "¡Aaaaaah, aaaah!", "¡Ay, aaaaah!"):
        config = SynthesisConfig(speaker_id=0, length_scale=2.4, noise_scale=.4, noise_w_scale=.2)
        pcm = np.concatenate([np.frombuffer(c.audio_int16_bytes, "<i2") for c in engine.synthesize(words, config)]).astype(np.float32) / 32768
        n = 1024
        good = [f0(pcm[i:i + n])[1] > .72 and np.abs(pcm[i:i + n]).max() > .08 for i in range(0, len(pcm) - n, 256)]
        run = start = 0
        for i, ok in enumerate(good + [False]):
            if ok:
                run += 1
            else:
                if best is None or run * 256 > len(best):
                    start = (i - run) * 256
                    best = pcm[start:start + run * 256 + n]
                run = 0
    return best


def scream(v, seed=6):
    """Pitch-synchronous grains: the throat of the speaker stays the same while the pitch climbs and breaks."""
    rng, n = np.random.default_rng(seed), int(LONG * RATE)
    t = np.arange(n) / RATE
    period = RATE / f0(v[len(v) // 3:len(v) // 3 + 1024])[0]
    # marks on the peaks of the source, one per period
    marks = [int(np.argmax(v[:int(period * 1.5)]))]
    while marks[-1] + 2.4 * period < len(v):
        near = int(marks[-1] + .75 * period)
        marks.append(near + int(np.argmax(v[near:near + int(period * .5)])))
    marks = [m for m in marks if m > period and m + period + 2 < len(v)]
    # only the open part of the vowel: most of the voice between 600 and 1500 Hz
    def opened(m):
        w = np.abs(np.fft.rfft(v[max(0, m - 512):m + 512] * np.hanning(len(v[max(0, m - 512):m + 512])), 1024)) ** 2
        return w[28:70].sum() / w[4:].sum()
    run = min(7, len(marks))
    first = max(range(len(marks) - run + 1), key=lambda i: sum(map(opened, marks[i:i + run])))
    marks = marks[first:first + run]
    wander = np.interp(t, np.linspace(0, LONG, 70), rng.normal(0, .03, 70))
    pitch = np.interp(t, [0, .10, .40, 1.2, 1.7, 2.1, LONG], [240, 360, 430, 395, 340, 250, 165]) * (1 + wander + .025 * np.sin(2 * np.pi * 6.1 * t))
    half = int(period)
    window, around, throat = np.hanning(2 * half), np.arange(-half, half), 1.14
    out, at = np.zeros(n + 4 * half), float(half)
    while at < n:
        # back and forth over the vowel, period by period
        k = marks[int(abs((at / n * 5) % 2 - 1) * (len(marks) - 1))]
        out[int(at) - half:int(at) + half] += window * np.interp(k + around * throat, np.arange(len(v)), v) * (1 + rng.normal(0, .06))
        at += RATE / pitch[int(at)] * (1 + rng.normal(0, .006))
    out = out[:n] / np.abs(out[:n]).max()
    loud = np.convolve(np.abs(out), np.ones(400) / 400, "same")
    out = np.tanh(2.6 * (out + np.diff(rng.normal(0, 1, n + 1)) * loud * .045))
    return out * np.interp(t, [0, .04, .5, 1.7, 2.3, LONG], [0, 1, 1, .85, .4, 0])


if __name__ == "__main__":
    v = vowel(sys.argv[1])
    pcm = (scream(v) * 26000).astype("<i2")
    out = Path(__file__).resolve().parents[1] / "Web/Grito.mp3"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:", "-af",
                    "highpass=f=120,lowpass=f=7000,aecho=0.8:0.5:60|110:0.18|0.1,loudnorm=I=-15:TP=-1.5", "-ar", str(RATE), "-codec:a", "libmp3lame", "-b:a", "64k", str(out)],
                   input=pcm.tobytes(), check=True)
    marks = [f0(pcm[i:i + 1024].astype(float)) for i in range(2000, len(pcm) - 9000, 6000)]
    print(f"vocal de {len(v) / RATE:.2f} s; grito de {len(pcm) / RATE:.2f} s; tono", [f"{a:.0f}Hz/{b:.2f}" for a, b in marks])
