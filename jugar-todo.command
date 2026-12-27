#!/bin/sh
# Doble clic para jugar la campaña con todo desbloqueado. Usa otra dirección, así que tu partida de siempre no se toca.
# Cada vez que se abre arranca de nuevo con todo lleno. Cerrá esta ventana para apagar el juego.
cd "$(dirname "$0")/web" || exit 1
port=8130
while nc -z 127.0.0.1 $port 2>/dev/null; do port=$((port + 1)); done
(sleep 1; open "http://localhost:$port/todo") &
echo "Jugando con todo desbloqueado en http://localhost:$port/todo"
exec python3 -c 'import sys, http.server as h
# La partida, con el orden que explica nucleo/src/aventura.blood ("Partida guardada")
p = [0] * 217
p[0], p[1], p[2], p[3], p[6] = 9, 1, 100, 30, 7
p[7] = 127                                                 # todos los talleres
p[15:24] = [31, 32, 33, 34, 35, 90, 98, 105, 106]          # puesto: soldado, motosierra, llaves de desguace, mochila de expedición y cañón doble
p[24:30] = [1048575] * 5 + [2047]                          # todo el equipo
p[38:41] = [13, 633257, 25]                                # lo que hay tirado en el valle, sin tocar
bag = [21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29, 4]      # mochila: provisiones y flechas
for i, k in enumerate(bag): p[118 + i] = (k + 1) * 100 + 5
p[182] = 12                                                # la guía, terminada
p[192], p[195] = 5, 1                                      # los capítulos ya contados y todos los lugares abiertos (modo libre)
for k in range(31): p[142 + k] = (k + 1) * 100 + 99        # cofre: 99 de cada cosa
page = ("<!doctype html><meta charset=utf-8><script>localStorage.partida=\"%s\";localStorage.partidaMapa=\"valle\";location.replace(\"/juego.html?juego=1&campania=1\")</script>" % ",".join(map(str, p))).encode()
class H(h.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header("Cache-Control", "no-cache"); super().end_headers()
    def do_GET(self):
        if self.path != "/todo": return super().do_GET()
        self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(page))); self.end_headers(); self.wfile.write(page)
h.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()' $port
