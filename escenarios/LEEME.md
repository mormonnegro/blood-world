# Cómo se hace un escenario

Cada escenario es una carpeta `escenarios/<nombre>/` con dos archivos en Blood. El motor (cámara, luces, sombras, mecánico, dron, controles) es compartido y no se toca.

- `mundo.blood`: relieve, qué se pisa, edificios, dónde va cada objeto, pasto, lugares de interés.
- `lugar.blood`: piezas propias, cinco momentos de luz, y pedazos de GLSL para piso, materiales, hojas, pasto, agua, partículas y horizonte.
- Si `lugar.blood` se hace largo, se puede partir: cualquier otro `.blood` de la carpeta también se compila (`namespace robots.lugar` o el que quieras).

Se arranca copiando `escenarios/plantilla/`, que tiene cada función obligatoria comentada. Todos los `pub` de la plantilla son obligatorios.

## Herramientas

```
./escenarios/armar.sh <nombre>            compila a web/mapas/<nombre>.wasm (5 s). Los errores citan una copia en $TMPDIR/armado/<nombre>
node escenarios/probar.mjs <nombre>       revisa memoria, caminos, choques, dron, cámara tapada (1 s). Tiene que decir "todo bien"
node escenarios/foto.mjs <nombre> a="lugar=1&hora=0.1" b="x=4&z=-20&hora=0.9&zoom=26" c="lugar=3&primera=1&mira=3.1&alto=0.1"
                                          fotos en /tmp/fotos/<nombre>-a.png y todas juntas en /tmp/fotos/<nombre>-hoja.png
```

`hora` 0 mediodía, 0.5 atardecer, 1 noche. `zoom` 9 a 30 (19 es lo normal). `mira` es el rumbo en radianes: 3.14 norte (-z), 1.57 este (+x), 0 sur. `alto` levanta la vista.
Las fotos se dibujan sin placa de video: la primera de cada tanda tarda 15 s y las demás 6 s, y hay una fila compartida, por orden de llegada, con 2 turnos. Sacá de a 3 o 4 por tanda y mirá la hoja. Corré las fotos con un timeout de 5 minutos.

## Medidas

- Mapa: x de -64 a 63, z de -68 a 63 (norte es -z). Más allá no hay piso. Se camina adentro de unos ±40 en x y -53 a 52 en z; el resto es fondo y tiene que verse lleno (lomas, bosque, muralla, mar) porque se ve en primera persona y de costado.
- El mecánico mide 1,8 m y camina a 4 m/s. Una puerta, 1,2 x 2,4. Una columna de templo, 5 a 9 m.
- **La cámara mira desde el sureste**: está a 19 m, hacia +x·0.56 y +z·0.83, unos 41 grados sobre el piso. Lo alto va al norte y al oeste de donde se camina; al sur y al este tiene que quedar bajo, o tapa al mecánico (el probador lo mide). En pantalla, arriba a la izquierda es noroeste.
- El sol de la plantilla viene del oeste y suroeste (-x, +z), así las caras que ve la cámara quedan bien iluminadas.
- El piso se dibuja con una grilla de 50 cm: los cortes verticales del relieve quedan dentados. Tapalos con rocas, muros o escalones hechos con piezas.
- `relief` es lo que se dibuja; `ground` es lo que se pisa. En puentes y escaleras `ground` sube por encima de `relief`, como rampa: se puede subir hasta unos 45 grados. Las cosas apoyadas ahí van con `put_at` (altura a mano).
- Los objetos del 40 al 55 se vuelven transparentes con un tramado cuando tapan al mecánico. Los del 56 al 63 son edificios: se cortan a 1,15 m del piso cuando tapan, así que tienen que tener piso adentro y verse bien cortados (paredes macizas, no una caja hueca sin piso). `size()` da medio ancho, medio fondo y alto; aplaná el relieve debajo.
- `wall` y `roof` tienen que coincidir con los edificios, y `solids` (radio en `put`, y `span` para los largos) con los objetos. Nada de paredes que se atraviesan ni de choques invisibles.

## Piezas compartidas (tipo en `put`)

0-1 ciprés, 2-3 roble, 4-6 roca (mide 2,6 m a escala 1), 7 helecho, 8 arbusto, 9 auto, 10 colectivo, 11 farol, 12 semáforo, 13 papeles, 14 tacho con fuego, 15 pedestal con la estatua del perro robot (hasta 3), 16 banco, 17 árbol seco, 18 valla, 19 carpa, 20 fogón, 21 cajas, 22 flores, 23 montaña de ladrillos, 24 contenedor de basura, 25 parada, 26 kiosco, 27 fuente, 28 hidrante, 29 columna estriada entera de 5,2 m, 30 columna rota, 31 tambor caído, 32 muro de piedra, 33 losa, 34 brasero de piedra con fuego, 35 arco, 36 puente de piedra (17 m de largo sobre z, tablero a 0,12 en las puntas y 0,67 en el medio).
Los fuegos son 14, 20, 34 y los propios que den altura en `flame()`: hasta 32 en total, y alumbran de verdad los 4 más cercanos. De noche son lo que más viste el lugar.

Mallas: `block` (caja biselada), `cube`, `cyl` (eje 0 x, 1 y, 2 z), `tube`, `pipe`, `ring`, `ball`, `blob`, `loft`, `quad`, `tri`, `card` (tarjeta de hoja), `fluted`, `smooth(limite)`. Ver `nucleo/src/malla.blood`; para copiar formas, `motor/src/piezas.blood` y `motor/src/ciudad.blood`. `m.xf` ubica (at, rot_x, rot_y, rot_z, compose), `m.mat` el material, `m.part` un número libre que llega como `vR`. Las caras miran para el lado de los vértices en sentido antihorario. En `m.xf` no se puede espejar ni escalar.
Materiales compartidos: 0 piedra, 1 corteza, 2 hoja de roble, 3 ciprés, 4 roca, 5 tela, 6 madera, 7 hierro, 8 brasa, 9 helecho, 10 flor, 11 revoque, 12 ladrillo, 14 chapa, 17 hormigón, 18 pizarra, 22 cobre verde. Propios: del 30 al 59. Las tarjetas (2, 3, 9, 10 y 26 a 29) solo con `card`.

## Límites

2000 objetos, 128 edificios, 1998 círculos de choque, 90000 matas de pasto, 32 fuegos, 3 estatuas. En las fotos: hasta 2,5 M de triángulos y 220 dibujos por cuadro. Una pieza repetida cientos de veces, menos de 700 triángulos; una única puede tener 15000. `relief` se llama cientos de miles de veces: nada de bucles largos adentro.

## Blood

- No hay imports. Los helpers `hash, noise, fbm, sm, bump, abs, low, high` están sueltos dentro de `robots.mundo`; desde `lugar` se llaman `robots.mundo.hash(...)`.
- `let` se puede reasignar. No hay variables globales, solo `const`. Sin `;` ni comentarios `/* */`.
- Números con tipo en arreglos y en los `if` que devuelven valor: `[1.0f32, 2.0]`, `if a { 1.0f32 } else { 0.0 }`. Convertir a mano: `i.to_f32()`, `x.to_u64()`. Los índices son u64.
- Pasar algo que se modifica: `put(mut o, ...)`, `fn f(mut m: robots.malla.Mesh)`. Parámetro sin usar: con guion bajo adelante.
- `x.sin()`, `a.atan2(b)`, `x.floor()`, `std.f32.clamp/min/max/PI/TAU/HALF_PI`. Un negativo como argumento va bien; `-x.sin()` es -(sin x).
- Dentro de las cadenas GLSL, `${...}` interpola y no puede haber comillas dobles. GLSL es ES 3.00: 1 no es 1., y los `fwidth/dFdx` solo en fragmentos. En los materiales, `n` llega solo de lectura.
- Más dudas: `/tmp/guia.txt` (buscá ahí antes de adivinar) o `~/.blood/bin/blood guide <tema>`.

## Qué es "bueno"

- La referencia es Titan Quest 2: vista de arriba, naturaleza densa, ruinas monumentales, luz cálida y sombras largas. Que cada foto parezca un cuadro del juego y no una maqueta: suelo con variedad, bordes tapados, cosas que se apoyan bien, nada flotando ni repetido en grilla.
- Un recorrido con ritmo: campamento al sur (fogón 20, carpa 19, cajas 21), un par de hitos en el camino, desvíos a los costados, y un gran final al norte que se vea imponente. Al menos una pieza única enorme que haga reconocible el lugar.
- Señales de la historia: las máquinas ganaron y la gente se fue. Alguna estatua del perro robot (15), el robot derribado (WRECK) en un lugar que cuente algo, el campamento chico del mecánico.
- Tres momentos lindos: mediodía, atardecer y noche. De noche se tiene que poder jugar: fuegos, luz de luna, algo propio que brille.
- En primera persona las cosas grandes tienen que imponer, y el horizonte tiene que cerrar el lugar.
