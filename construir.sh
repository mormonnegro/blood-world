#!/bin/sh
# Compila el juego, los escenarios, el sonido, el servidor y la página, y corre las pruebas.
# Un escenario solo: escenarios/armar.sh valle
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-/opt/homebrew/opt/llvm/bin/clang}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-/opt/homebrew/bin/wasm-ld}"
(cd motor && blood build robots --target wasm32-unknown-unknown --emit cdylib -o ../web/robots.wasm)
blood build sonido --target wasm32-unknown-unknown --emit cdylib -o web/sonido.wasm
blood build servidor.main --release -o servidor/servidor
./servidor/servidor pagina > web/portada.html
# De a cuatro, y cada uno se prueba apenas compila
ls -d escenarios/*/ | xargs -n 1 basename | grep -v plantilla | xargs -P 4 -I % sh -c './escenarios/armar.sh % && node escenarios/probar.mjs % > "${TMPDIR:-/tmp}/armado/%.txt" && echo "%: todo bien" || { echo "%: FALLA"; cat "${TMPDIR:-/tmp}/armado/%.txt"; exit 1; }'
blood test nucleo --release
node probar.mjs &
node probar-ritmo.mjs
node probar-pagina.mjs
node probar-mundo.mjs
node probar-aventura.mjs
wait
