#!/bin/sh
# Copia lo que usa el juego a publicar/sitio y lo sube a enjambre.mormon.garden.
# Compilar y probar antes: ./construir.sh
set -e
cd "$(dirname "$0")"
rm -rf sitio
mkdir -p sitio/mapas
cp ../web/juego.html sitio/index.html
cp ../web/puente.js ../web/sonido.js ../web/robots.wasm ../web/sonido.wasm sitio/
cp ../web/mapas/*.jpg ../web/mapas/*.wasm sitio/mapas/
rm -f sitio/mapas/plantilla.wasm
[ "$1" = "--armar" ] || npx --yes wrangler deploy
