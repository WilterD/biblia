"""Build the BLL (Santa Biblia libre Latinoamericano, eBible.org, public domain) Job script.

Reads Tools/bll_job.json (verse text from eBible.org spabll_readaloud.zip) and writes
Tools/turns.json (verse, speaker, text), Web/story.json (chapter rows) and refreshes the
speaker cast for the 42 chapters. Run: python3 Tools/adapt_bll.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / "Tools/bll_job.json").read_text(encoding="utf-8"))
old_story = json.loads((ROOT / "Web/story.json").read_text(encoding="utf-8"))
titles = {
    1: "La tierra de Uz", 2: "Siete noches", 3: "La noche de mi nacimiento",
    4: "El murmullo", 5: "La herida y la venda", 6: "El cauce seco", 7: "La lanzadera",
    8: "Las raíces del junco", 9: "Entre dos partes", 10: "Manos de alfarero",
    11: "Más alto que el cielo", 12: "Preguntar a la tierra", 13: "Mi defensa",
    14: "El retoño", 15: "El viento de oriente", 16: "Un testigo en lo alto",
    17: "Al borde de la fosa", 18: "La red escondida", 19: "Mi defensor vive",
    20: "La dulzura breve", 21: "Casas en paz", 22: "Las acusaciones",
    23: "Los cuatro rumbos", 24: "Los linderos", 25: "Bajo la luna",
    26: "Al borde del cielo", 27: "Hasta mi último aliento", 28: "La mina y el secreto",
    29: "La puerta de la ciudad", 30: "La música del duelo", 31: "La firma de Job",
    32: "El más joven", 33: "También soy de barro", 34: "Escuchar y discernir",
    35: "Más arriba de las nubes", 36: "Las gotas suspendidas", 37: "Antes del torbellino",
    38: "La voz en el viento", 39: "Las criaturas libres",
    40: "El segundo desafío y Behemot", 41: "Leviatán", 42: "La intercesión",
}

CHAPTER_SPEAKER = {
    3: "Job", 4: "Elifaz", 5: "Elifaz", 6: "Job", 7: "Job", 8: "Bildad", 9: "Job", 10: "Job",
    11: "Zofar", 12: "Job", 13: "Job", 14: "Job", 15: "Elifaz", 16: "Job",
    17: "Job", 18: "Bildad", 19: "Job", 20: "Zofar", 21: "Job", 22: "Elifaz",
    23: "Job", 24: "Job", 25: "Bildad", 26: "Job", 27: "Job", 28: "Job",
    29: "Job", 30: "Job", 31: "Job", 32: "Eliú", 33: "Eliú", 34: "Eliú",
    35: "Eliú", 36: "Eliú", 37: "Eliú", 38: "Dios", 39: "Dios", 40: "Dios",
    41: "Dios", 42: "Narradora",
}
INTRO_ONLY = {
    3: {1, 2}, 4: {1}, 6: {1}, 8: {1}, 9: {1}, 11: {1}, 12: {1}, 15: {1},
    16: {1}, 18: {1}, 19: {1}, 20: {1}, 21: {1}, 22: {1}, 23: {1}, 25: {1},
    26: {1}, 27: {1}, 29: {1}, 32: {1, 2, 3, 4, 5}, 34: {1}, 35: {1}, 36: {1},
    38: {1},
}


def cut(text, marker, speaker, before="Narradora"):
    """Split text at `marker` into a narrator prefix and a speech suffix."""
    i = text.index(marker)
    return [(before, text[:i].strip()), (speaker, text[i:].strip())]


def split_ch1(v, text):
    if v == 5:
        i = text.index("“")
        j = text.index("”.", i) + 2
        return [("Narradora", text[:i].strip()), ("Job", text[i:j]),
                ("Narradora", text[j:].strip())]
    if v == 7:
        a = text.index("“")
        b = text.index("”", a) + 1
        c = text.index("“", b)
        return [("Narradora", text[:a].strip()), ("Dios", text[a:b]),
                ("Narradora", text[b:c].strip()), ("Satanás", text[c:].strip())]
    if v == 8:
        return cut(text, "“", "Dios")
    if v == 9:
        return cut(text, "“", "Satanás")
    if v == 10:
        return [("Satanás", text)]
    if v == 11:
        return [("Satanás", text)]
    if v == 12:
        a = text.index("“")
        j = text.index("”.", a) + 2
        return [("Narradora", text[:a].strip()), ("Dios", text[a:j]),
                ("Narradora", text[j:].strip())]
    if v == 14:
        return cut(text, "“", "Mensajero")
    if v in (15, 19):  # the messengers finish their own reports
        return [("Mensajero", text)]
    if v == 16:
        return cut(text, "“", "Mensajero")
    if v == 17:
        return cut(text, "“", "Mensajero")
    if v == 18:
        return cut(text, "“", "Mensajero")
    if v == 21:
        return cut(text, "“", "Job")
    return [("Narradora", text)]


def split_ch2(v, text):
    if v == 2:
        a = text.index("“")
        b = text.index("”", a) + 1
        c = text.index("“", b)
        return [("Narradora", text[:a].strip()), ("Dios", text[a:b]),
                ("Narradora", text[b:c].strip()), ("Satanás", text[c:].strip())]
    if v == 3:
        return cut(text, "“", "Dios")
    if v == 4:
        return cut(text, "“", "Satanás")
    if v == 5:
        return [("Satanás", text)]
    if v == 6:
        return cut(text, "“", "Dios")
    if v == 9:
        return cut(text, "“", "Esposa")
    if v == 10:
        a = text.index("“")
        b = text.index("”", a) + 1
        return [("Narradora", text[:a].strip()), ("Job", text[a:b]),
                ("Narradora", text[b:].strip())]
    return [("Narradora", text)]


def split_ch42(v, text):
    if v in (1,):
        return [("Narradora", text)]
    if v == 7:
        return cut(text, "“", "Dios")
    if v == 8:
        return [("Dios", text)]
    if 2 <= v <= 6:
        return [("Job", text)]
    return [("Narradora", text)]


def split_ch40(v, text):
    if v in (1, 3, 6):
        return [("Narradora", text)]
    if v == 2 or v >= 7:
        return [("Dios", text)]
    return [("Job", text)]


def split_ch38(v, text):
    if v == 1:
        return [("Narradora", text)]
    return [("Dios", text)]


def split_ch32(v, text):
    if v <= 5:
        return [("Narradora", text)]
    if v == 6 and "“" in text:
        return cut(text, "“", "Eliú")
    return [("Eliú", text)]


def split_chapter(ch, verses, old_rows):
    rows = []
    for v, text in enumerate(verses, 1):
        text = text.strip()
        if ch == 1:
            segs = split_ch1(v, text)
        elif ch == 2:
            segs = split_ch2(v, text)
        elif ch == 42:
            segs = split_ch42(v, text)
        elif ch == 40:
            segs = split_ch40(v, text)
        elif ch == 38:
            segs = split_ch38(v, text)
        elif ch == 32:
            segs = split_ch32(v, text)
        elif ch == 31 and v == 40:
            segs = cut(text, "Aquí terminan", "Narradora", "Job")
        elif ch in INTRO_ONLY and v in INTRO_ONLY[ch]:
            segs = [("Narradora", text)]
        elif ch in (34, 35, 36) and v == 1:
            segs = [("Narradora", text)]
        else:
            speaker = CHAPTER_SPEAKER.get(ch, "Narradora")
            if ch in (34, 35, 36) and v > 1:
                speaker = "Eliú"
            segs = [(speaker, text)]
        for speaker, part in segs:
            if part:
                rows.append([v, speaker, part])
    return rows


turns, story = [], []
for ch in range(1, 43):
    verses = source[str(ch)]
    rows = split_chapter(ch, verses, None)
    # Chapter story text joins turns back per verse in order.
    per_verse = {}
    for v, speaker, text in rows:
        per_verse[v] = (per_verse.get(v, "") + " " + text).strip()
    full = " ".join(per_verse[v] for v in sorted(per_verse))
    first_speaker = next((s for v, s, _ in rows if s != "Narradora"), "Narradora")
    turns.append(rows)
    story.append([f"Job {ch}:1–{len(verses)}", first_speaker, full, titles[ch]])

(ROOT / "Tools/turns.json").write_text(json.dumps(turns, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
(ROOT / "Web/story.json").write_text(json.dumps(story, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

# Print a compact report of speakers per chapter for review.
from collections import Counter
print("chapters", len(turns), "turns", sum(len(c) for c in turns))
for i, rows in enumerate(turns, 1):
    c = Counter(s for _, s, _ in rows)
    print(i, len(rows), dict(c))
