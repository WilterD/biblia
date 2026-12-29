"""Judges (BLL, public domain, eBible.org spabll_vpl.zip) with voices: text, cast, cues and MP3.

  python3 Tools/jueces.py text  spabll_vpl.txt engwebp_vpl.txt   -> Tools/jueces_turnos.json, Tools/jueces_web.json
  python3 Tools/jueces.py voice /path/to/piper/models [--only 4 7] -> Web/Jueces{n}.mp3, Web/jueces.json

The text is never altered: tests join the turns again and compare them with the edition by hash.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TURNS, ENGLISH = ROOT / "Tools/jueces_turnos.json", ROOT / "Tools/jueces_web.json"
N = "Narradora"

# Who speaks each quotation, in order. Quotations left out here are read by the narrator: they are
# words reported by nobody on stage or names inside a sentence.
SAID = {
    1: {1: "Israel", 2: "Yahvé", 3: "Judá", 7: "Adoni-bezec", 12: "Caleb", 14: "Caleb", 15: "Acsa", 24: "Espía"},
    2: {1: "Ángel", 2: "Ángel", 3: "Ángel", 20: "Yahvé", 21: "Yahvé", 22: "Yahvé"},
    3: {19: ["Aod", "Eglón"], 20: "Aod", 24: "Siervo", 28: "Aod"},
    4: {6: "Débora", 7: "Débora", 8: "Barac", 9: "Débora", 14: "Débora", 18: "Jael", 19: "Sísara", 20: "Sísara", 22: "Jael"},
    5: {v: "Débora" for v in range(2, 32)},
    6: {8: "Profeta", 9: "Profeta", 10: "Profeta", 12: "Ángel", 13: "Gedeón", 14: "Yahvé", 15: "Gedeón", 16: "Yahvé", 17: "Gedeón",
        18: ["Gedeón", "Yahvé"], 20: "Ángel", 22: "Gedeón", 23: "Yahvé", 25: "Yahvé", 26: "Yahvé", 29: ["Vecino", "Vecino"], 30: "Vecino",
        31: "Joás", 32: "Vecino", 36: "Gedeón", 37: "Gedeón", 39: "Gedeón"},
    7: {2: "Yahvé", 3: "Yahvé", 4: "Yahvé", 5: "Yahvé", 7: "Yahvé", 9: "Yahvé", 10: "Yahvé", 11: "Yahvé", 13: "Centinela", 14: "Compañero",
        15: "Gedeón", 17: "Gedeón", 18: "Gedeón", 20: "Israel", 24: "Mensajero"},
    8: {1: "Efraín", 2: "Gedeón", 3: "Gedeón", 5: "Gedeón", 6: "Anciano", 7: "Gedeón", 9: "Gedeón", 15: "Gedeón", 18: ["Gedeón", "Zeba"],
        19: "Gedeón", 20: "Gedeón", 21: "Zeba", 22: "Israel", 23: "Gedeón", 24: "Gedeón", 25: "Israel"},
    9: {2: "Abimelec", 3: "Siquemita", **{v: "Jotam" for v in range(7, 21)}, 28: "Gaal", 29: ["Gaal", "Gaal"], 31: "Mensajero", 32: "Mensajero",
        33: "Mensajero", 36: ["Gaal", "Zebul"], 37: "Gaal", 38: "Zebul", 48: "Abimelec", 54: "Abimelec"},
    10: {10: "Israel", 11: "Yahvé", 12: "Yahvé", 13: "Yahvé", 14: "Yahvé", 15: "Israel", 18: "Anciano"},
    11: {2: "Hermano", 6: "Anciano", 7: "Jefté", 8: "Anciano", 9: "Jefté", 10: "Anciano", 12: "Jefté", 13: "Rey de Amón",
         **{v: "Mensajero" for v in range(15, 28)}, 30: "Jefté", 31: "Jefté", 35: "Jefté", 36: "Hija de Jefté", 37: "Hija de Jefté", 38: "Jefté"},
    12: {1: "Efraín", 2: "Jefté", 3: "Jefté", 4: "Efraín", 5: ["Efraín", "Galaadita", "Efraín"], 6: ["Galaadita", "Efraín"]},
    13: {3: "Ángel", 4: "Ángel", 5: "Ángel", 6: "Mujer de Manoa", 7: "Mujer de Manoa", 8: "Manoa", 10: "Mujer de Manoa", 11: ["Manoa", "Ángel"],
         12: "Manoa", 13: "Ángel", 14: "Ángel", 15: "Manoa", 16: "Ángel", 17: "Manoa", 18: "Ángel", 22: "Manoa", 23: "Mujer de Manoa"},
    14: {2: "Sansón", 3: ["Manoa", "Sansón"], 12: "Sansón", 13: ["Sansón", "Filisteo"], 14: "Sansón", 15: "Filisteo", 16: ["Timnatea", "Sansón"],
         18: ["Filisteo", "Sansón"]},
    15: {1: "Sansón", 2: "Suegro", 3: "Sansón", 6: ["Filisteo", "Vecino"], 7: "Sansón", 10: ["Judá", "Filisteo"], 11: ["Judá", "Sansón"],
         12: ["Judá", "Sansón"], 13: "Judá", 16: "Sansón", 18: "Sansón"},
    16: {2: ["Vecino", "Filisteo"], 5: "Príncipe", 6: "Dalila", 7: "Sansón", 9: "Dalila", 10: "Dalila", 11: "Sansón", 12: "Dalila",
         13: ["Dalila", "Sansón"], 14: "Dalila", 15: "Dalila", 17: "Sansón", 18: "Dalila", 20: ["Dalila", "Sansón"], 23: "Príncipe", 24: "Filisteo",
         25: "Filisteo", 26: "Sansón", 28: "Sansón", 30: "Sansón"},
    17: {2: ["Micaía", "Madre"], 3: "Madre", 9: ["Micaía", "Levita"], 10: "Micaía", 13: "Micaía"},
    18: {2: "Anciano", 3: "Danita", 4: "Levita", 5: "Danita", 6: "Levita", 8: "Anciano", 9: "Danita", 10: "Danita", 14: "Danita", 18: "Levita",
         19: "Danita", 23: "Danita", 24: "Micaía", 25: "Danita"},
    19: {5: "Suegro", 6: "Suegro", 8: "Suegro", 9: "Suegro", 11: "Criado", 12: "Levita", 13: "Levita", 17: "Anciano", 18: "Levita", 19: "Levita",
         20: "Anciano", 22: "Hombre de Gabaa", 23: "Anciano", 24: "Anciano", 28: "Levita", 30: "Israel"},
    20: {3: "Israel", 4: "Levita", 5: "Levita", 6: "Levita", 7: "Levita", 8: "Israel", 9: "Israel", 10: "Israel", 12: "Mensajero", 13: "Mensajero",
         18: ["Israel", "Yahvé"], 23: ["Israel", "Yahvé"], 28: ["Finees", "Yahvé"], 32: ["Benjamín", "Israel"], 39: "Benjamín"},
    21: {1: "Israel", 3: "Israel", 5: ["Israel", "Israel"], 6: "Israel", 7: "Israel", 8: "Israel", 10: "Anciano", 11: "Anciano", 16: "Anciano",
         17: "Anciano", 18: "Anciano", 19: "Anciano", 20: "Anciano", 21: "Anciano", 22: "Anciano"},
}

# Piper voice, speaker, pace and pitch. A pitch other than 1 gives another person the same recording.
A, B, C, D, S, W, F = ("es_MX-ald-medium", 0), ("es_ES-carlfm-medium", 0), ("es_ES-davefx-medium", 0), ("es_AR-daniela-high", 0), \
    ("es_ES-sharvard-medium", 0), ("es_MX-claude-high", 0), ("es_ES-sharvard-medium", 1)
CAST = {
    N: (*D, 1.0, 1), "Yahvé": (*B, 1.13, .97), "Ángel": (*B, 1.06, 1.05), "Débora": (*F, 1.02, 1), "Jael": (*W, 1.02, 1.03), "Acsa": (*W, .98, 1.08),
    "Dalila": (*F, .98, 1.05), "Timnatea": (*W, .96, 1.1), "Mujer de Manoa": (*W, 1.0, .98), "Hija de Jefté": (*W, 1.04, 1.12), "Madre": (*F, 1.06, .93),
    "Gedeón": (*A, 1.0, 1), "Barac": (*C, .98, 1), "Aod": (*C, 1.0, .97), "Sísara": (*S, 1.0, .95), "Eglón": (*S, 1.12, .86), "Caleb": (*S, 1.08, .96),
    "Adoni-bezec": (*B, 1.08, .9), "Judá": (*A, .98, .95), "Israel": (*C, 1.0, .93), "Espía": (*A, .92, 1.04), "Siervo": (*A, .94, 1.08),
    "Profeta": (*S, 1.06, 1), "Vecino": (*C, .93, 1.05), "Joás": (*S, 1.0, .92), "Centinela": (*A, .95, 1.06), "Compañero": (*C, .95, .95),
    "Mensajero": (*A, .93, 1.02), "Efraín": (*S, .92, 1.04), "Anciano": (*S, 1.1, .9), "Zeba": (*B, 1.0, .92), "Abimelec": (*C, .96, .9),
    "Siquemita": (*A, .95, .94), "Jotam": (*A, .97, 1.09), "Gaal": (*S, .93, 1.06), "Zebul": (*C, 1.0, 1.04), "Hermano": (*C, .93, .98),
    "Jefté": (*S, .98, .97), "Rey de Amón": (*B, 1.02, .88), "Galaadita": (*C, .95, .92), "Manoa": (*S, 1.05, 1), "Sansón": (*C, 1.02, .86),
    "Filisteo": (*A, .94, .91), "Suegro": (*S, 1.03, .94), "Príncipe": (*B, .98, .94), "Micaía": (*C, 1.0, 1.03), "Levita": (*A, 1.03, 1.03),
    "Danita": (*S, .94, .98), "Criado": (*A, .93, 1.1), "Hombre de Gabaa": (*B, .92, .9), "Finees": (*S, 1.07, 1.02), "Benjamín": (*A, .93, .92),
}
RATE = 22050


def verses(path):
    book = {}
    for line in Path(path).read_text(encoding="utf-8-sig").splitlines():
        if line.startswith("JDG "):
            _, ref, text = line.split(" ", 2)
            n, v = map(int, ref.split(":"))
            book.setdefault(n, []).append([v, re.sub(r"\s+", " ", text).strip()])
    return [book[n] for n in sorted(book)]


def split(chapter, rows):
    """Turns [verse, speaker, text]. A quotation may stay open over several verses."""
    turns, open_ = [], False
    for v, text in rows:
        parts, at = [], 0
        for m in re.finditer("[“”]", text):
            if m[0] == "“" and not open_:
                if text[at:m.start()].strip(" "):
                    parts.append([False, text[at:m.start()]])
                at, open_ = m.start(), True
            elif m[0] == "”" and open_:
                end = m.end() + (len(text) > m.end() and text[m.end()] in ".,;:")
                parts.append([True, text[at:end]])
                at, open_ = end, False
        if text[at:].strip():
            parts.append([open_, text[at:]])
        if chapter == 5 and v > 1:  # the song: verses without marks belong to it, except the closing line of 5:31
            parts = [[True, text]] if v < 31 else [[not p[1].lstrip().startswith("Y la tierra reposó"), p[1]] for p in parts]
        who, k = SAID.get(chapter, {}).get(v), 0
        for said, words in parts:
            speaker = N
            if said:
                speaker = (who if isinstance(who, str) else who[min(k, len(who) - 1)]) if who else None
                k += 1
                if speaker is None:
                    print("sin voz:", chapter, v, words[:60])
                    speaker = N
            if turns and turns[-1][0] == v and turns[-1][1] == speaker:
                turns[-1][2] += " " + words.strip()
            else:
                turns.append([v, speaker, words.strip()])
        if isinstance(who, list) and k != len(who):
            print("revisar", chapter, v, who, [p[1][:30] for p in parts])
    return turns


def text(args):
    book, web = verses(args.source), verses(args.english)
    assert [len(c) for c in book] == [len(c) for c in web] and sum(map(len, book)) == 618
    turns = [split(n + 1, rows) for n, rows in enumerate(book)]
    for rows, own in zip(book, turns, strict=True):
        for v, line in rows:
            assert re.sub(r"\s", "", "".join(t for w, _, t in own if w == v)) == re.sub(r"\s", "", line), (v, line)
    missing = {t[1] for c in turns for t in c} - set(CAST)
    assert not missing, missing
    digest = hashlib.sha256(re.sub(r"\s", "", "".join(t for c in book for _, t in c)).encode()).hexdigest()
    TURNS.write_text(json.dumps({"edition": "spabll", "sha256": digest, "chapters": turns}, ensure_ascii=False, indent=0))
    ENGLISH.write_text(json.dumps([[t for _, t in c] for c in web], ensure_ascii=False, indent=0))
    print(sum(map(len, turns)), "turnos", digest[:12])


def voice(models, i, lines):
    import numpy as np
    from voices import SynthesisConfig, load
    sound, cues, at = [], [], 0.0
    for v, speaker, line in lines:
        model, actor, pace, pitch = CAST[speaker]
        engine = load(Path(models), model)
        config = SynthesisConfig(speaker_id=actor, length_scale=pace * pitch, noise_scale=.52, noise_w_scale=.42)
        # short sentences are one cue each; long ones are divided at a semicolon so that pictures and captions follow the voice
        for phrase in re.split(r"(?<=[.!?;])\s+(?=[^”’])", line):
            pcm = np.concatenate([np.frombuffer(c.audio_int16_bytes, "<i2") for c in engine.synthesize(phrase.replace("Yahvé", "Yavé"), config)]).astype(np.float32)
            if pitch != 1:
                pcm = np.interp(np.arange(0, len(pcm) - 1, pitch), np.arange(len(pcm)), pcm)
            loud = np.flatnonzero(np.abs(pcm) > 260)
            pcm = pcm[max(0, loud[0] - 500):loud[-1] + 1400]
            cues.append([round(at, 3), round(at + len(pcm) / RATE, 3), speaker, phrase, v])
            rest = np.zeros(int(RATE * (.14 if phrase.endswith(";") else .34 if phrase.endswith("?") else .27)), np.float32)
            sound += [pcm, rest]
            at += (len(pcm) + len(rest)) / RATE
    pcm = np.concatenate(sound).astype("<i2").tobytes()
    out = ROOT / f"Web/Jueces{i + 1}.mp3"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:", "-af",
                    "highpass=f=65,loudnorm=I=-18:TP=-2:LRA=9", "-ar", str(RATE), "-codec:a", "libmp3lame", "-b:a", "56k", str(out)], input=pcm, check=True)
    raw = np.frombuffer(subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(out), "-ar", str(RATE), "-ac", "1", "-f", "s16le", "pipe:"]), "<i2").astype(float)
    rms = np.sqrt(np.mean(np.square(raw[:len(raw) // 882 * 882].reshape(-1, 882)), axis=1))
    track = dict(cues=cues, mouth=np.clip(rms / 16, 0, 255).astype(int).tolist())
    folder = ROOT / "Intermediate/Jueces"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{i + 1}.json").write_text(json.dumps(track, ensure_ascii=False))
    print("voz", i + 1, round(at / 60, 1), "min", flush=True)


def record(args):
    from concurrent.futures import ProcessPoolExecutor
    chapters, english = json.loads(TURNS.read_text())["chapters"], json.loads(ENGLISH.read_text())
    picked = [n - 1 for n in args.only] if args.only else sorted(range(21), key=lambda i: -sum(len(t[2]) for t in chapters[i]))
    with ProcessPoolExecutor(int(os.environ.get("PIPER_WORKERS", "3"))) as pool:
        for job in [pool.submit(voice, args.models, i, chapters[i]) for i in picked]:
            job.result()
    rows = [json.loads((ROOT / f"Intermediate/Jueces/{i + 1}.json").read_text()) | {"english": english[i]} for i in range(21)]
    (ROOT / "Web/jueces.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    todo = parser.add_subparsers(required=True)
    p = todo.add_parser("text")
    p.add_argument("source")
    p.add_argument("english")
    p.set_defaults(run=text)
    p = todo.add_parser("voice")
    p.add_argument("models")
    p.add_argument("--only", type=int, nargs="*")
    p.set_defaults(run=record)
    args = parser.parse_args()
    args.run(args)
