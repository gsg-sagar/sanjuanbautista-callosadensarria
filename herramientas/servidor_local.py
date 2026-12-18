# -*- coding: utf-8 -*-
"""Servidor local para ver la web tal como se vera publicada en GitHub Pages.
Uso: doble clic en 1-VER-WEB-LOCAL.bat, o bien:  python herramientas/servidor_local.py
Se cierra con Ctrl+C o cerrando la ventana. No se sube a internet."""
import http.server, os, sys, threading, webbrowser
from urllib.parse import unquote, urlsplit

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # carpeta de la web (una por encima de herramientas)
PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 8001


class Web(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".webp": "image/webp",
                      ".woff2": "font/woff2", ".json": "application/json; charset=utf-8",
                      ".txt": "text/plain; charset=utf-8"}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=RAIZ, **k)

    def translate_path(self, path):
        # Como GitHub Pages: /horarios sirve horarios.html
        ruta = unquote(urlsplit(path).path)
        if ruta != "/" and not os.path.splitext(ruta)[1] and not ruta.endswith("/"):
            if os.path.isfile(os.path.join(RAIZ, ruta.lstrip("/") + ".html")):
                path = ruta + ".html"
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # nunca ensena una version antigua
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        pagina = os.path.join(RAIZ, "404.html")
        if code == 404 and os.path.exists(pagina):
            with open(pagina, "rb") as f:
                cuerpo = f.read()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(cuerpo)
            return
        super().send_error(code, message, explain)


if __name__ == "__main__":
    if not os.path.exists(os.path.join(RAIZ, "index.html")):
        sys.exit("No encuentro index.html en " + RAIZ)
    servidor = None
    for p in range(PUERTO, PUERTO + 10):
        try:
            servidor = http.server.ThreadingHTTPServer(("127.0.0.1", p), Web)
            break
        except OSError:
            print("Puerto", p, "ocupado, probando el siguiente...")
    if servidor is None:
        sys.exit("No hay puertos libres.")
    url = "http://localhost:%d/" % servidor.server_address[1]
    print("\n  Web en marcha:", url)
    print("  Carpeta servida:", RAIZ)
    print("  Para pararla, cierre esta ventana o pulse Ctrl+C.\n")
    if os.environ.get("SIN_NAVEGADOR") is None:
        threading.Timer(0.8, webbrowser.open, [url]).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("Servidor parado.")
