"""Pace the recorded narration for the stage, without changing a word.

1. Every cue starts and ends with the voice, so captions and pictures never run ahead of it.
2. DIRECTED breaks a phrase at its comma, or opens a rest, so that each action has its time.

Run once after Tools/voices.py. A phrase already divided is left as it is.
"""
import json
import subprocess
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

RATE = 22050
# chapter: [(seconds in the recording, rest to add, words that close the phrase before the cut or None)]
DIRECTED = {
    1: [(102.65, .55, "atacaron"), (103.67, .45, None), (105.90, .50, "espada,"), (108.34, 1.1, None),
        (111.24, .40, None), (116.38, .50, None), (118.85, 1.0, None),
        (121.79, .50, None), (124.18, 1.1, "grupos,"), (125.72, .90, "camellos"), (126.73, .60, None),
        (128.90, .60, "espada,"), (131.25, 1.1, None),
        (134.03, .40, None), (138.43, .60, None), (143.24, .80, None), (146.75, .70, None),
        # Job 1:20: he rises, tears his robe, shaves his head and bows down, one act after another
        (149.13, 1.6, None), (150.52, 1.5, "levantó,"), (151.39, 2.9, "ropa,"), (152.28, 3.6, "cabeza,"),
        (154.14, 1.6, None)],
    2: [(55.61, .90, "rascarse,"), (89.33, .50, None), (92.21, .50, None), (93.74, 1.5, "gritos,"),
        (94.91, 1.3, "ropa"), (97.79, 1.2, None)],
    6: [(79.86, .90, None), (81.87, .50, "míos,"), (84.15, .50, "arroyo,"), (86.53, .90, None), (90.58, .80, None),
        (95.05, 1.3, None), (97.66, .60, "buscándolos,"), (100.91, 1.2, None), (104.30, .60, "mirada,"),
        (106.97, 1.0, None), (109.90, .60, "seguros,"), (110.80, .50, "allí,"), (112.95, 1.6, None)],
}


def decode(i):
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", f"Web/Line{i}.mp3",
                                   "-ar", str(RATE), "-ac", "1", "-f", "s16le", "pipe:"])
    return np.frombuffer(pcm, "<i2").astype(float)


def envelope(sound, step):
    return np.sqrt(np.square(sound[:len(sound) // step * step].reshape(-1, step)).mean(1))


def divide(cues, at, words):
    """Split the cue that holds `at` after the given words."""
    k = next(k for k, c in enumerate(cues) if c[0] < at < c[1])
    start, end, who, line, verse = cues[k]
    head, found, tail = line.partition(words + " ")
    assert found and tail, (words, line)
    cues[k:k + 1] = [[start, at, who, head + words, verse], [at, end, who, tail, verse]]


def direct(i, sound, cues):
    plan = DIRECTED[i + 1]
    parts, last, fade = [], 0, np.linspace(1, 0, int(.018 * RATE))
    for at, _, words in plan:
        if words:
            divide(cues, at, words)
    for at, rest, _ in plan:
        cut = int(at * RATE)
        piece = sound[last:cut].copy()
        piece[-len(fade):] *= fade
        if last:
            piece[:len(fade)] *= fade[::-1]
        parts += [piece, np.zeros(int(rest * RATE))]
        last = cut
    parts.append(sound[last:])

    def moved(t, opening):
        return t + sum(rest for at, rest, _ in plan if (at <= t if opening else at < t))
    for c in cues:
        c[0], c[1] = moved(c[0], True), moved(c[1], False)
    return np.concatenate(parts)


def pace(i, track):
    sound, cues = decode(i), track["cues"]
    changed = i + 1 in DIRECTED and not any(c[3].endswith(DIRECTED[i + 1][0][2] or "\0") for c in cues)
    changed = changed and not any(c[3].endswith(p[2]) for c in cues for p in DIRECTED[i + 1] if p[2])
    if changed:
        sound = direct(i, sound, cues)
        folder = Path("Intermediate/Dialogue")
        folder.mkdir(parents=True, exist_ok=True)
        with wave.open(str(folder / f"Line{i}.wav"), "wb") as out:
            out.setparams((1, 2, RATE, 0, "NONE", ""))
            out.writeframes(sound.astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(folder / f"Line{i}.wav"),
                        "-codec:a", "libmp3lame", "-b:a", "112k", f"Web/Line{i}.mp3"], check=True)
        sound = decode(i)
        track["mouth"] = np.clip(envelope(sound, RATE // 25) / 16, 0, 255).astype(int).tolist()
    step = RATE // 100
    loud = envelope(sound, step) > 200
    for c in cues:
        a, z = int(c[0] * RATE / step), int(c[1] * RATE / step)
        voiced = np.flatnonzero(loud[a:z])
        if len(voiced):
            c[0] = round(max(c[0], (a + voiced[0]) * step / RATE - .03), 3)
            c[1] = round(min(c[1], (a + voiced[-1]) * step / RATE + .06), 3)
    return track


if __name__ == "__main__":
    path = Path("Web/tracks.json")
    tracks = json.loads(path.read_text())
    with ThreadPoolExecutor(4) as pool:
        tracks = list(pool.map(pace, range(len(tracks)), tracks))
    path.write_text(json.dumps(tracks, ensure_ascii=False))
    for i, track in enumerate(tracks):  # voices.py --only joins these files
        Path(f"Intermediate/Dialogue/Line{i}.json").write_text(json.dumps(track, ensure_ascii=False))
