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
# Las pruebas que no dependen de los escenarios corren mientras se compilan. Si una falla, se ve su salida entera
t="${TMPDIR:-/tmp}/armado"; mkdir -p "$t"
prueba() { nombre="$1"; shift; if "$@" > "$t/$nombre.log" 2>&1; then tail -n 2 "$t/$nombre.log"; else echo "$nombre: FALLA"; cat "$t/$nombre.log"; return 1; fi; }
prueba nucleo blood test nucleo --release & p1=$!
(prueba modelos node probar.mjs && prueba ritmo node probar-ritmo.mjs && prueba pagina node probar-pagina.mjs && prueba ciudad node probar-mundo.mjs) & p2=$!
# De a cuatro, y cada uno se prueba apenas compila
ls -d escenarios/*/ | xargs -n 1 basename | grep -v plantilla | xargs -P 4 -I % sh -c './escenarios/armar.sh % && node escenarios/probar.mjs % > "${TMPDIR:-/tmp}/armado/%.txt" && echo "%: todo bien" || { echo "%: FALLA"; cat "${TMPDIR:-/tmp}/armado/%.txt"; exit 1; }'
prueba aventura-juego node probar-aventura.mjs juego & p3=$!
prueba aventura-mouse node probar-aventura.mjs mouse & p4=$!
prueba aventura-sandbox node probar-aventura.mjs sandbox & p5=$!
prueba aventura-refugio node probar-aventura.mjs refugio & p6=$!
prueba aventura-campania node probar-aventura.mjs campania
wait $p3
wait $p4
wait $p5
wait $p6
prueba sonido node probar-sonido.mjs
wait $p1
wait $p2
