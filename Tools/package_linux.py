"""Build a portable offline WebGL distribution and a Linux desktop launcher."""
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from web import ROOT, build_static_bundle

out = ROOT / "dist"
out.mkdir(exist_ok=True)
with TemporaryDirectory() as staging:
    base = Path(staging) / "Uz-Job"
    build_static_bundle(base / "site")
    (base / "site").rename(base / "Web")
    (base / "Tools").mkdir()
    for name in ("linux_app.py", "web.py"):
        shutil.copy2(ROOT / "Tools" / name, base / "Tools")
    shutil.copy2(ROOT / "uz-linux", base)
    shutil.copy2(ROOT / "node_modules/three/LICENSE", base / "Web/vendor/three")
    (base / "LEEME.txt").write_text(
        "Ejecuta ./uz-linux con Python 3 y Chromium instalados.\n"
        "WASD para caminar, E para interactuar, V para cambiar de cámara.\n"
        "Espacio pausa la voz. Flechas izquierda y derecha cambian de versículo.\n"
        "Para web, publica el contenido de Web en un servidor HTTP.\n"
    )
    print(shutil.make_archive(str(out / "Uz-Job"), "zip", staging))
