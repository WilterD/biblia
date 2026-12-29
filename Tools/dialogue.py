"""Generate the Unreal chapter index and timed captions from the same web tracks."""
import json
from pathlib import Path


def literal(value):
    return "TEXT("+json.dumps(value,ensure_ascii=False)+")"


story = json.loads(Path("Web/story.json").read_text())
tracks = json.loads(Path("Web/tracks.json").read_text())
chapters, cues = [], []
for row, track in zip(story, tracks, strict=True):
    chapters.append(f"    {{{literal(row[0])}, {literal(row[3])}, {len(cues)}, {len(track['cues'])}}},")
    for start, end, speaker, phrase, verse in track["cues"]:
        cues.append(f"    {{{start:.3f}f, {end:.3f}f, {verse}, {literal(speaker)}, {literal(phrase)}}},")
for name, lines in [("Lines", chapters), ("Cues", cues)]:
    Path("Source/Biblia",name+".inl").write_text("\n".join(lines)+"\n")
