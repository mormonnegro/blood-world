#!/bin/sh
# Copia lo que usa el juego a publicar/sitio y lo sube.
#   ./publicar.sh             a blood.mormon.garden (al entrar toca un lugar al azar)
#   ./publicar.sh aventura    a aventura.mormon.garden (al entrar abre el sandbox)
# Con --armar al final solo arma la carpeta, sin subir. Compilar y probar antes: ./construir.sh
set -e
cd "$(dirname "$0")"
config=wrangler.jsonc
[ "$1" = "aventura" ] && { config=aventura.jsonc; shift; }
rm -rf sitio
mkdir -p sitio/mapas sitio/iconos sitio/fuentes sitio/voces
cp ../web/juego.html sitio/index.html
# Sin lugar elegido, sigue la partida guardada o empieza en el valle
[ $config = aventura.jsonc ] && perl -0pi -e 's{<title>}{<script>if (!new URLSearchParams(location.search).get("mapa")) { let m; try { m = localStorage.libre && localStorage.libreMapa; } catch {} history.replaceState(null, "", "?mapa=" + (/^[a-z]+\$/.test(m || "") ? m : "valle") + "&juego=1" + location.hash); }</script>\n<title>}' sitio/index.html
cp ../web/puente.js ../web/manifest.json ../web/icono.png ../web/sonido.js ../web/robots.wasm ../web/sonido.wasm sitio/
cp ../web/iconos/*.webp sitio/iconos/
cp ../web/fuentes/* sitio/fuentes/
cp ../web/voces/*.mp3 sitio/voces/
cp ../web/mapas/*.jpg ../web/mapas/*.wasm sitio/mapas/
rm -f sitio/mapas/plantilla.wasm
[ "$1" = "--armar" ] || npx --yes wrangler deploy --config $config
