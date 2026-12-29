"""Check the exact Santa Biblia libre Latinoamericano (BLL) text, all cue boundaries, audio and distribution."""
import hashlib
import json
import subprocess
import zipfile
from pathlib import Path
from unittest import TestCase, main

WEB = Path("Web")
# SHA-256 of the nested array of verse texts, compared with eBible.org spabll_readaloud.zip (Job, 42 chapters)
EDITION = "2b629713c7336ae3ffafb858be9efc480f427019de359f4ab443517ab39270b3"


class Campaign(TestCase):
    def test_book(self):
        story = json.loads((WEB/"story.json").read_text())
        tracks = json.loads((WEB/"tracks.json").read_text())
        turns = json.loads(Path("Tools/turns.json").read_text())
        self.assertEqual(len(story), 42)
        self.assertEqual(len(tracks), 42)
        verses = []
        for i, (chapter, track, speakers) in enumerate(zip(story, tracks, turns, strict=True)):
            self.assertEqual(chapter[0], f"Job {i+1}:1–{speakers[-1][0]}")
            texts = []
            for n in range(1, speakers[-1][0]+1):
                text = " ".join(t for v, _, t in speakers if v==n)
                self.assertTrue(text)
                texts.append(text)
                words = "".join(c[3] for c in track["cues"] if c[4]==n)
                self.assertEqual("".join(words.split()), "".join(text.split()))
            self.assertEqual(chapter[2], " ".join(texts))
            verses.append(texts)
            previous = 0
            for start, end, name, phrase, verse in track["cues"]:
                self.assertGreaterEqual(start, previous)
                self.assertGreater(end,start)
                self.assertIn(name, [w for v,w,t in speakers if v==verse])
                previous = end
            path = WEB/f"Line{i}.mp3"
            pcm = subprocess.check_output(["ffmpeg","-v","error","-xerror","-i",str(path),
                "-ar","22050","-ac","1","-f","s16le","pipe:"])
            self.assertAlmostEqual(len(pcm)/44100,len(track["mouth"])/25,delta=.05)
            self.assertAlmostEqual(len(pcm)/44100,previous,delta=.6)  # the closing rest follows the last word
            for start,end,*_ in track["cues"]:
                self.assertGreater(max(track["mouth"][int(start*25):int(end*25)]),1)
        digest = hashlib.sha256(json.dumps(verses, ensure_ascii=False).encode()).hexdigest()
        self.assertEqual(digest,EDITION)

    def test_bundle(self):
        with zipfile.ZipFile("dist/Uz-Job.zip") as bundle:
            self.assertIsNone(bundle.testzip())
            self.assertTrue(bundle.getinfo("Uz-Job/uz-linux").external_attr >> 16 & 0o111)
            for source in WEB.iterdir():
                if source.suffix in (".glb",".mp3",".json",".png") or source.name in ("effects.js","uz.js","parables.js","visions.js","discourses.js","leviatan.js","arroyo.js") or source.name.startswith("jueces") and source.suffix == ".js":
                    self.assertEqual(bundle.read("Uz-Job/Web/"+source.name),source.read_bytes())
            self.assertNotIn("Uz-Job/Web/tasks.json",bundle.namelist())
            for name, old, new in [("index.html",b"../node_modules/three/",b"./vendor/three/"),
                                   ("jueces.html",b"../node_modules/three/",b"./vendor/three/"),
                                   ("game.js",b"../Docs/Cuaderno.md",b"./Docs/Cuaderno.md")]:
                self.assertEqual(bundle.read("Uz-Job/Web/"+name),(WEB/name).read_bytes().replace(old,new))


if __name__ == "__main__":
    main()
