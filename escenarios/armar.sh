#!/bin/sh
# Compila un escenario: armar.sh valle → web/mapas/valle.wasm
# Junta el motor compartido con escenarios/valle/mundo.blood y lugar.blood (más cualquier otro .blood de esa carpeta, que va al motor).
set -e
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-/opt/homebrew/opt/llvm/bin/clang}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-/opt/homebrew/bin/wasm-ld}"
raiz="$PWD"; de="escenarios/$1"; a="${TMPDIR:-/tmp}/armado/$1"
[ -f "$de/mundo.blood" ] && [ -f "$de/lugar.blood" ] || { echo "faltan mundo.blood o lugar.blood en $de"; exit 1; }
mkdir -p "$a/motor/src" "$a/nucleo/src" web/mapas
rsync -a --delete motor/ "$a/motor/"; rsync -a --delete nucleo/ "$a/nucleo/"
printf "namespace robots.lugar\n\npub const NAME: str = \"%s\"\n" "$1" > "$a/motor/src/nombre.blood"; cp "$de"/*.blood "$a/motor/src/"; mv "$a/motor/src/mundo.blood" "$a/nucleo/src/mundo.blood"; rm -f "$a/nucleo/src/noche_tests.blood" "$a/nucleo/src/pagina.blood"
echo 'Workspace { members: ["motor", "nucleo"] }' > "$a/workspace.blood"
cd "$a/motor"
blood build robots --target wasm32-unknown-unknown --emit cdylib -o "$a/$1.wasm" > "$a/salida.txt" 2>&1 || { grep -v '^ok' "$a/salida.txt" | head -60; exit 1; }
mv "$a/$1.wasm" "$raiz/web/mapas/$1.wasm"
echo "listo: web/mapas/$1.wasm, $(($(stat -f %z "$raiz/web/mapas/$1.wasm") / 1024)) KB"
