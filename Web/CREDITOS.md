# Job · Texto y voces

Texto bíblico de la **Santa Biblia libre Latinoamericano (BLL)**, de dominio público, publicada por [eBible.org](https://ebible.org/find/details.php?id=spabll). Job se reproduce íntegro, con la división de versículos de esa edición. El texto se cotejó con el archivo de lectura en voz alta del editor.

Las notas de contexto que aparecen en pantalla y los textos de la hacienda son de este proyecto. No forman parte del texto bíblico.

Voces sintéticas creadas localmente con Piper. Se ajustaron el ritmo y las pausas, se normalizó la sonoridad y se comprimieron las pistas en MP3. Los modelos no se incluyen. Los siguientes enlaces identifican las fichas originales, sus autores y las licencias declaradas para los conjuntos de datos.

- Narradora · [Daniela, es_AR, high](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_AR/daniela/high/MODEL_CARD). OpenSLR 61, entrenamiento de larcanio, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Esposa · [Claude, es_MX, high](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/claude/high/MODEL_CARD). HirCoir, Apache 2.0.
- Dios y los mensajeros · [Carlfm, es_ES, medium](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_ES/carlfm/medium/MODEL_CARD). Lecturas LibriVox de Tux, dominio público.
- Elifaz y Satanás · [SHARVARD, es_ES, medium](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_ES/sharvard/medium/MODEL_CARD). [Corpus SHARVARD](https://datashare.ed.ac.uk/handle/10283/574), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Bildad, Zofar y Eliú · [Davefx, es_ES, medium](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_ES/davefx/medium/MODEL_CARD). OHF Voice, CC0.
- Job · [Ald, es_MX, medium](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/ald/medium/MODEL_CARD). Ald Mexican Spanish, Unlicense.

Mapa de la Tierra basado en [Natural Earth, Land 1:110m](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/), de dominio público.

## Job en inglés
[World English Bible](https://ebible.org/Scriptures/engwebp_vpl.zip), dominio público, eBible.org. Síntesis local con Piper y los modelos [Ryan low](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ryan/low) y [Lessac low](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/low). Los tiempos en inglés se convierten al reloj de la puesta en escena BLL por versículo. Las voces son sintéticas. Los modelos de voz no se distribuyen con el juego.

## Jueces
Texto íntegro de la BLL y subtítulos de la World English Bible, ambos de dominio público y descargados de eBible.org. Las voces usan los mismos modelos de Piper que Job. Algunos personajes comparten modelo con otro tono y otro ritmo. El grito de Adoni-bezec (`Grito.mp3`) parte de una vocal sintetizada con la misma voz del personaje y procesada con `Tools/grito.py`. Las notas de escena, los textos de las misiones y sus diálogos son de este proyecto. Los dioses y la zorra son modelos propios (`Art/dioses.py`, `Art/beasts.py`); las piezas arqueológicas que siguen se citan en `Docs/Cuaderno.md`.
