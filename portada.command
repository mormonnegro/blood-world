#!/bin/sh
# Doble clic para abrir la página con su servidor. Cerrá esta ventana para apagarlo.
cd "$(dirname "$0")" || exit 1
[ -x servidor/servidor ] || ./construir.sh || exit 1
(sleep 1; open "http://localhost:8124/") &
exec ./servidor/servidor
