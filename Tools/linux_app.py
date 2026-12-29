#!/usr/bin/env python3
"""Ejecutable de escritorio nativo para Linux (GTK3 + WebKit2GTK WebGL2, con respaldo Chromium/Chrome).

Permite ejecutar 'Uz · La voz en el viento' como una ventana nativa en Linux sin instalar Unreal Engine,
con aceleración hardware WebGL2, audio directo sin bloqueo de autoplay y atajo F11 para pantalla completa.

Uso:
  ./uz-linux
  python3 Tools/linux_app.py [--fullscreen] [--browser] [--check]
"""
import argparse
import os
import shutil
import subprocess
import sys
import webbrowser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from web import start_background_server  # noqa: E402


def find_chromium_like():
    candidates = [
        os.environ.get("CHROME_BIN"),
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/snap/bin/chromium",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/usr/bin/brave-browser",
    ]
    for c in candidates:
        if c and shutil.which(c):
            return shutil.which(c)
    return None


def can_use_webkit_gtk():
    try:
        import gi

        gi.require_version("Gtk", "3.0")
        gi.require_version("WebKit2", "4.1")
        from gi.repository import Gtk, WebKit2  # noqa: F401

        return True
    except Exception:
        try:
            import gi

            gi.require_version("Gtk", "3.0")
            gi.require_version("WebKit2", "4.0")
            from gi.repository import Gtk, WebKit2  # noqa: F401

            return True
        except Exception:
            return False


def run_webkit_gtk(url: str, fullscreen: bool = False):
    import gi

    gi.require_version("Gtk", "3.0")
    try:
        gi.require_version("WebKit2", "4.1")
    except ValueError:
        gi.require_version("WebKit2", "4.0")
    from gi.repository import Gdk, Gtk, WebKit2

    ok, _ = Gtk.init_check(sys.argv[:1])
    if not ok:
        raise RuntimeError("No se detectó servidor gráfico X11/Wayland (DISPLAY/WAYLAND_DISPLAY).")

    win = Gtk.Window(title="Uz · La voz en el viento")
    win.set_default_size(1280, 760)
    win.set_position(Gtk.WindowPosition.CENTER)

    settings = WebKit2.Settings()
    for prop, val in (
        ("enable-webgl", True),
        ("enable-webaudio", True),
        ("enable-media-stream", True),
        ("media-playback-requires-user-gesture", False),
        ("enable-smooth-scrolling", True),
        ("hardware-acceleration-policy", WebKit2.HardwareAccelerationPolicy.ALWAYS),
    ):
        if settings.find_property(prop) is not None:
            settings.set_property(prop, val)

    webview = WebKit2.WebView.new_with_settings(settings)
    bg = Gdk.RGBA(0.067, 0.106, 0.149, 1.0)
    webview.set_background_color(bg)
    win.add(webview)

    state = {"fullscreen": fullscreen}

    def on_key_press(_widget, event):
        if event.keyval == Gdk.KEY_F11:
            state["fullscreen"] = not state["fullscreen"]
            if state["fullscreen"]:
                win.fullscreen()
            else:
                win.unfullscreen()
            return True
        return False

    win.connect("key-press-event", on_key_press)
    win.connect("destroy", Gtk.main_quit)

    webview.load_uri(url)
    win.show_all()
    if fullscreen:
        win.fullscreen()
    Gtk.main()


def run_browser_app(url: str, fullscreen: bool = False):
    browser = find_chromium_like()
    if browser:
        # A separate profile keeps the app alive even with an existing browser session.
        profile = Path(os.environ.get("XDG_DATA_HOME") or Path.home()/".local/share")/"uz-job"/"browser"
        profile.mkdir(parents=True, exist_ok=True)
        cmd = [browser, f"--user-data-dir={profile}", "--no-first-run", f"--app={url}", "--window-size=1280,760", "--autoplay-policy=no-user-gesture-required"]
        if fullscreen:
            cmd.append("--start-fullscreen")
        proc = subprocess.Popen(cmd)
        proc.wait()
        return
    print(f"Abriendo en el navegador predeterminado: {url}")
    webbrowser.open(url)
    input("Presiona Enter para cerrar el servidor local...\n")


def main():
    parser = argparse.ArgumentParser(description="Ejecutar Uz · La voz en el viento en Linux")
    parser.add_argument("--fullscreen", action="store_true", help="Iniciar en pantalla completa")
    parser.add_argument("--browser", action="store_true", help="Usar ventana en modo app de Chromium/Chrome en vez de GTK")
    parser.add_argument("--check", action="store_true", help="Verificar entorno gráfico y servidor local sin abrir ventana")
    args = parser.parse_args()

    # localStorage is scoped by origin, including the port.
    try:
        server, url = start_background_server(port=18442)
    except OSError as exc:
        parser.error(f"No se pudo abrir el puerto local 18442. Cierra otra instancia de Uz. {exc}")
    try:
        has_gtk = can_use_webkit_gtk()
        chrome = find_chromium_like()
        if args.check:
            import urllib.request

            with urllib.request.urlopen(url, timeout=5) as resp:
                status = resp.status
            print(
                f"OK · Linux runtime listo | HTTP={status} | WebKit2GTK={has_gtk} | Browser={chrome or 'xdg-open'} | URL={url}"
            )
            return

        if not args.browser and has_gtk:
            run_webkit_gtk(url, fullscreen=args.fullscreen)
        else:
            run_browser_app(url, fullscreen=args.fullscreen)
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
