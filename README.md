# Blood

Un juego 3D de supervivencia que corre en el navegador. Se llama igual que el lenguaje en el que está escrito, [Blood](https://github.com/anomalyco/blood). Se ve desde arriba y también se puede jugar en primera persona. Un mecánico y su dron recorren 21 lugares en ruinas.

**Jugar: https://blood.mormon.garden** (al entrar toca un lugar al azar; con `?mapa=selva` se abre uno en particular)

**El sandbox: https://aventura.mormon.garden** (se publica aparte, con `./publicar/publicar.sh aventura`)

| | | |
|---|---|---|
| ![](web/mapas/valle.jpg) El valle de los templos | ![](web/mapas/acropolis.jpg) La acrópolis sobre el mar | ![](web/mapas/desierto.jpg) Las tumbas de arena |
| ![](web/mapas/selva.jpg) La ciudad bajo la selva | ![](web/mapas/jardin.jpg) Los jardines del emperador | ![](web/mapas/nieve.jpg) El monasterio helado |
| ![](web/mapas/volcan.jpg) La forja del volcán | ![](web/mapas/pantano.jpg) La necrópolis hundida | ![](web/mapas/caverna.jpg) El templo bajo tierra |
| ![](web/mapas/puerto.jpg) El puerto inundado | ![](web/mapas/centro.jpg) El centro de la ciudad | ![](web/mapas/castillo.jpg) El castillo sitiado |
| ![](web/mapas/feria.jpg) La feria abandonada | ![](web/mapas/oeste.jpg) El pueblo del cañón | ![](web/mapas/arrecife.jpg) El mar que se secó |
| ![](web/mapas/hongos.jpg) El bosque de los hongos gigantes | ![](web/mapas/salar.jpg) El salar de las antenas | ![](web/mapas/estacion.jpg) La estación terminal |
| ![](web/mapas/colosos.jpg) El campo de los gigantes caídos | ![](web/mapas/fiordo.jpg) La aldea del fiordo | ![](web/mapas/andes.jpg) Las terrazas del cóndor |

Se puede pasear por los 21 lugares o abrir **el sandbox**: todo el equipo, los talleres construidos y los 21 mapas abiertos, sin misiones. El botón Sandbox (tecla P) abre un panel para ponerse cualquier conjunto o arma, elegir el nivel del equipo, sacar materiales, hacer aparecer cualquier enemigo o guardián en cualquier mapa, viajar, cambiar la hora y no recibir daño. En todos los mapas del sandbox hay **zombies**: el común camina lento y avisa a los que tiene cerca, el corredor es rápido y flojo, y el soldado lleva casco y chaleco y aguanta mucho (`nucleo/src/propias.blood` y `propias_pelea.blood`). En la campaña no aparecen. Sus voces son lo único grabado del juego: se hicieron con ElevenLabs y están en `web/voces`. Es donde se prueban las dinámicas antes de armar la campaña de nuevo. Las reglas están en `nucleo/src/arenero.blood` y el panel en `motor/src/arenero.blood`.

**Las misiones y la campaña están apagadas, pero siguen en el código**: se abren agregando `&campania=1` a la dirección (`juego.html?mapa=valle&juego=1&campania=1`), con su propia partida guardada. Lo que sigue cuenta cómo son.

En la campaña, el valle es tu base y desde ahí se sale a los otros lugares, cada uno con sus perros y sus materiales. Se talan árboles, que dejan la leña en el piso y vuelven a crecer, se juntan chatarra, cables y baterías en una mochila chica, y se revisan los baúles, barriles y armarios de cada lugar, que a veces traen equipo; se esquivan o se pelean los perros robot con la barreta y con el dron, y se vuelve a construir un banco de trabajo, un cofre y una estación para el dron, y a fabricar lo que se lleva puesto: 14 uniformes militares y de servicio (cazador, policía, bombero, soldado, químico, comando...) de cinco prendas cada uno, 18 armas, herramientas, mochilas y módulos para el dron. Las mejores armas piden materiales de los lugares más difíciles. Pasan los días: de noche los perros van a buscarte al campamento, pero a la luz de la fogata no entran, y se puede dormir hasta que amanezca. Todo suena (se apaga desde el menú). Las bayas curan. Si caés, la mochila queda tirada donde fue. La partida se guarda sola en el navegador.

Al empezar de cero, 11 misiones cortas enseñan a jugar: caminar, juntar, talar, construir el cofre y el banco, pelear, salir a otro lugar y volver. Un cartel dice qué hacer, las flechas del piso marcan por dónde ir y algunas dan un premio. Se pueden saltear al principio o desde el menú. Las reglas están en `nucleo/src/misiones.blood` y los textos en `motor/src/guia.blood`.

Después viene **la campaña**, en cinco capítulos: Los alrededores, La red, Tierra adentro, Los gigantes y La fábrica. Cada uno abre lugares nuevos. En cada lugar hay algo que hacer (apagar repetidoras, tumbar perros o prender una radio y aguantar) para que dé la cara su guardián; al tumbarlo, el lugar queda liberado, deja una pieza de equipo y cada amanecer manda materiales al cofre. Con los núcleos que dejan los guardianes, las armas, las prendas y los módulos del dron se mejoran de +1 a +5. Hay perros rápidos y flojos, y otros lentos y duros. Ocho lugares tienen además una máquina propia, que pelea a su manera: la fumigadora de la selva larga gas en abanico, la estibadora del puerto embiste, el tirador del cañón dispara de lejos y el antimotines de la estación se cubre con un escudo, la podadora del jardín corre con las cuchillas girando hasta que se recalienta, el auxilio del centro repara a los demás, el mortero del castillo bombardea por arriba de las paredes y la mina del arrecife rueda y explota (`nucleo/src/propias.blood`, `motor/src/cuerpos_a.blood` y `cuerpos_b.blood`). Terminada la fábrica se puede subir la alerta, hasta nueve veces: vuelven los guardianes, más bravos. El modo libre abre todos los lugares de una. Los capítulos y los guardianes están en `nucleo/src/capitulos.blood` y las reglas en `nucleo/src/campania.blood`.

## Cómo está hecho

Los modelos, las texturas, las animaciones y el sonido se generan con código: no hay archivos 3D ni grabaciones. Blood se compila a WebAssembly y dibuja con WebGL2. Los shaders son GLSL, guardados dentro de los archivos de Blood. `web/puente.js` conecta Blood con el navegador.

- `motor/`: dibujo, cámara, personaje, dron, controles y menú
- `nucleo/`: reglas y cálculos compartidos, con sus pruebas
- `escenarios/`: un programa aparte por lugar. [Cómo se hace uno](escenarios/LEEME.md)
- `sonido/`: la música y los efectos de la portada
- `servidor/`: arma la portada
- `web/`: lo que se abre en el navegador, ya compilado. `index.html` es la página de los primeros prototipos y es lo único que usa Three.js

## Correrlo

Con Python 3 alcanza, porque los mapas ya vienen compilados:

```
cd web && python3 -m http.server 8123
```

Y abrir http://localhost:8123/juego.html. En Mac también sirve el doble clic en `jugar.command`. Con `jugar-todo.command` la campaña arranca con todo desbloqueado, sin tocar la partida de siempre.

## Compilarlo

Hace falta Blood 0.0.21, LLVM (`clang` y `wasm-ld`) y Node. Las rutas se cambian con `BLOOD_CC` y `BLOOD_WASM_LD`.

```
./construir.sh                compila todo y corre las pruebas
./escenarios/armar.sh selva   compila un solo lugar
```

## Controles

En la compu: WASD o mantener apretado para caminar, Shift para correr, clic derecho o E para mandar el dron, F para el faro, V para primera persona, M para cambiar de lugar.

En la aventura: un clic (o un toque) en un árbol, algo del piso, un perro o la fogata va hasta ahí y lo hace; Espacio levanta todo lo que hay cerca e I abre el inventario: ahí se arrastra (con mouse o con el dedo) de un lugar a otro, al cofre, o afuera para dejarlo en el piso; un clic fuera de la ventana lo cierra. H come bayas.

En el teléfono: palanca fija para caminar (al borde, corre), tocar un lugar para ir, dos dedos para acercar. Arranca con gráficos livianos y ajusta la calidad solo; se cambia en el menú.

## De otros

Three.js (MIT, `web/vendor/LICENSE`). Barlow y Big Shoulders Stencil (SIL Open Font License, en `web/fuentes/`).
