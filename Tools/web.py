#!/usr/bin/env python3
"""Servidor web local y empaquetador estático autocontenido para despliegue web.

Uso:
  python3 Tools/web.py                 # Sirve el proyecto en http://127.0.0.1:8170/Web/
  python3 Tools/web.py --open          # Sirve y abre el navegador predeterminado
  python3 Tools/web.py --port 8080     # Sirve en el puerto indicado
  python3 Tools/web.py --build dist    # Genera carpeta estática lista para cualquier hosting web
"""
import argparse
import functools
import http.server
import os
import re
import shutil
import socket
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".md": "text/markdown; charset=utf-8",
        ".glb": "model/gltf-binary",
        ".wav": "audio/wav",
    }

    def do_GET(self):
        # Chromium needs byte ranges for reliable verse seeking before buffering finishes.
        request = self.headers.get("Range","")
        match = re.fullmatch(r"bytes=(\d+)-(\d*)",request)
        path = Path(self.translate_path(self.path))
        if not match or path.suffix != ".mp3" or not path.is_file():
            return super().do_GET()
        size = path.stat().st_size
        start = int(match[1])
        end = min(size-1,int(match[2] or size-1))
        if end < start:
            self.send_error(416)
            return
        self.send_response(206)
        self.send_header("Accept-Ranges","bytes")
        self.send_header("Content-Range",f"bytes {start}-{end}/{size}")
        self.send_header("Content-Type","audio/mpeg")
        self.send_header("Content-Length",str(end-start+1))
        self.end_headers()
        with path.open("rb") as source:
            source.seek(start)
            self.wfile.write(source.read(end-start+1))

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class ThreadingHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True


def start_background_server(host="127.0.0.1", port=0):
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer((host, port), handler)
    actual_port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://{host}:{actual_port}/Web/"


def build_static_bundle(dest_dir: Path):
    """Construye un paquete estático 100% autocontenido para subir a cualquier hosting web."""
    dest = dest_dir.resolve()
    if dest == ROOT or ROOT in dest.parents and dest.name in ("Art", "Source", "Web", "Docs", "Tools"):
        raise ValueError(f"Elige una carpeta de salida dedicada (por ejemplo 'dist'), no {dest}")
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True, exist_ok=True)

    # 1. Copiar recursos de Web/ (modelos GLB, voces WAV, guion JSON, código JS, licencia)
    skip = {"test.js", "render.js"}
    for item in (ROOT / "Web").iterdir():
        if item.name in skip:
            continue
        shutil.copy2(item, dest / item.name)

    # 2. Copiar Docs/Cuaderno.md dentro del paquete para no depender de ../Docs/
    docs_out = dest / "Docs"
    docs_out.mkdir(exist_ok=True)
    shutil.copy2(ROOT / "Docs" / "Cuaderno.md", docs_out / "Cuaderno.md")

    # 3. Copiar únicamente los módulos necesarios de Three.js (build + loaders + utils)
    three_src = ROOT / "node_modules" / "three"
    if not three_src.exists():
        raise RuntimeError("Falta node_modules/three. Ejecuta 'npm ci' primero.")
    three_dst = dest / "vendor" / "three"
    (three_dst / "build").mkdir(parents=True, exist_ok=True)
    shutil.copy2(three_src / "build" / "three.module.js", three_dst / "build" / "three.module.js")
    if (three_src / "build" / "three.core.js").exists():
        shutil.copy2(three_src / "build" / "three.core.js", three_dst / "build" / "three.core.js")
    shutil.copytree(three_src / "examples" / "jsm", three_dst / "examples" / "jsm")

    # 4. Reescribir rutas relativas en las páginas y en game.js dentro del bundle
    for page in ("index.html", "jueces.html"):
        html = (dest / page).read_text(encoding="utf-8")
        html = html.replace("../node_modules/three/", "./vendor/three/")
        (dest / page).write_text(html, encoding="utf-8")

    game_js = (dest / "game.js").read_text(encoding="utf-8")
    game_js = re.sub(r'fetch\("\.\./Docs/Cuaderno\.md"\)', 'fetch("./Docs/Cuaderno.md")', game_js)
    (dest / "game.js").write_text(game_js, encoding="utf-8")

    print(f"Paquete web estático generado en: {dest}")
    print(f"Puedes servirlo en cualquier hosting estático o probarlo con: python3 -m http.server -d {dest} 8170")


def main():
    parser = argparse.ArgumentParser(description="Servidor web y empaquetador de Uz · La voz en el viento")
    parser.add_argument("--host", default="127.0.0.1", help="Dirección de escucha (por defecto 127.0.0.1)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8170")), help="Puerto HTTP")
    parser.add_argument("--open", action="store_true", help="Abrir automáticamente en el navegador")
    parser.add_argument("--build", metavar="DIR", help="Generar carpeta estática autocontenida (ej. dist)")
    args = parser.parse_args()

    if args.build:
        build_static_bundle(Path(args.build))
        return

    handler = functools.partial(QuietHandler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer((args.host, args.port), handler)
    except OSError:
        # Si el puerto predeterminado está ocupado, asigna uno libre automáticamente
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind((args.host, 0))
            free_port = s.getsockname()[1]
        print(f"Puerto {args.port} en uso; cambiando al puerto libre {free_port}.")
        server = ThreadingHTTPServer((args.host, free_port), handler)

    host, port = server.server_address
    url = f"http://{host}:{port}/Web/"
    print(f"Uz · La voz en el viento disponible en: {url}", flush=True)
    if args.open:
        threading.Timer(0.35, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
