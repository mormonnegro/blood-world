#!/bin/sh
# Doble clic para jugar. Cerrá esta ventana para apagar el juego.
cd "$(dirname "$0")/web" || exit 1
port=8123
while nc -z 127.0.0.1 $port 2>/dev/null; do port=$((port + 1)); done
(sleep 1; open "http://localhost:$port/juego.html") &
echo "Jugando en http://localhost:$port/juego.html"
# Sin copias guardadas: cada recarga trae lo último
exec python3 -c 'import sys, http.server as h
class H(h.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header("Cache-Control", "no-cache"); super().end_headers()
h.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()' $port
