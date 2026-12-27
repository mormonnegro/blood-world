// Revisa un escenario sin dibujarlo: node escenarios/probar.mjs valle
// Que entre en memoria, que se pueda llegar a todos los lugares, que nadie atraviese paredes ni caiga al agua, y que la cámara no quede tapada.
import { readFileSync } from "node:fs";
import { openWorld } from "../web/mundo.js";
const name = process.argv[2], bad = [], ok = (c, m) => { if (!c && bad.length < 25) bad.push(m); return c; };
const { instance } = await WebAssembly.instantiate(readFileSync(new URL(`../web/mapas/${name}.wasm`, import.meta.url)), { env: new Proxy({}, { get: () => () => 0 }) });
const e = instance.exports, t0 = performance.now(), w = openWorld(instance), fin = (a, id) => { const i = a.findIndex((x) => !Number.isFinite(x)); ok(i < 0, `${id}: valor inválido en la posición ${i}`); return a; };
const list = fin(w.scatter(), "objetos"), circles = fin(w.solids(), "choques"), grass = fin(w.grass(), "pasto"), n = list.length / 9, WATER = e.level(0), EX = e.level(3) - 64, EZ = e.level(4) - 68, BIG = ((EX + 64) * (EZ + 68)) / 16896;
const count = {}; for (let i = 0; i < list.length; i += 9) count[list[i]] = (count[list[i]] ?? 0) + 1;
// Lo que entra en la memoria reservada
ok(n <= 3500, `${n} objetos: entran 3500`); ok(circles.length / 3 < 2700, `${circles.length / 3} círculos de choque: entran 2700`); ok(grass.length / 6 <= 90000 * BIG, `${grass.length / 6} matas de pasto: hasta ${Math.round(90000 * BIG)}`);
ok((count[15] ?? 0) <= 3, "más de 3 estatuas (tipo 15)"); ok((count[14] ?? 0) + (count[20] ?? 0) + (count[34] ?? 0) <= 32, "más de 32 fuegos");
let houses = 0, all = 0; for (const [k, c] of Object.entries(count)) { ok(+k === Math.floor(+k) && k >= 0 && k < 64, "tipo de objeto inválido " + k); if (k >= 56) houses += c; }
ok(houses <= 128, `${houses} edificios (56 a 63): hasta 128`);
const heavy = []; for (const k in count) { const d = fin(w.prop(+k), "pieza " + k); ok(d.length > 0 && d.length % 24 === 0, `la pieza ${k} no tiene geometría`); const t = d.length / 24; all += t * count[k]; heavy.push([k, count[k], t]); }
for (let i = 0; i < list.length; i += 9) ok(list[i + 1] > -90 && list[i + 1] < EX + 26 && list[i + 3] > -90 && list[i + 3] < EZ + 26, `objeto ${list[i]} fuera del mapa en ${list[i + 1]}, ${list[i + 3]}`);
for (let i = 0; i < grass.length; i += 6) if (!ok(grass[i] >= -64 && grass[i] < EX + 12 && grass[i + 2] >= -68 && grass[i + 2] < EZ + 8, `pasto fuera del mapa en ${grass[i]}, ${grass[i + 2]}`)) break;
console.log("tipo×cantidad (triángulos c/u):", heavy.map(([k, c, t]) => `${k}×${c}(${t})`).join(" "));
console.log(`${n} objetos, ${(all / 1e6).toFixed(2)}M triángulos en todo el mapa, ${circles.length / 3} choques, ${grass.length / 6} matas; armado en ${Math.round(performance.now() - t0)} ms`);
ok(all < 6e6, "más de 6M de triángulos en el mapa: aligerá las piezas repetidas");
w.setSolid(circles);
// Se inunda el mapa desde el comienzo con las mismas reglas que el paso del mecánico
const C = 0.4, G = 400, key = (i, j) => (i + G) * 1000 + j + G, g = (x, z) => w.ground(x, z);
const grid = new Map(); for (let i = 0; i < circles.length; i += 3) { const r = circles[i + 2] + 0.28; for (let a = Math.floor((circles[i] - r) / 2); a <= (circles[i] + r) / 2; a++) for (let b = Math.floor((circles[i + 1] - r) / 2); b <= (circles[i + 1] + r) / 2; b++) { const k = key(a, b); grid.has(k) ? grid.get(k).push(i) : grid.set(k, [i]); } }
const free = (x, z) => { if (!w.walkable(x, z, 0.28)) return false; const a = g(x + 0.3, z) - g(x - 0.3, z), b = g(x, z + 0.3) - g(x, z - 0.3); if (a * a + b * b > 0.42) return false; for (const i of grid.get(key(Math.floor(x / 2), Math.floor(z / 2))) ?? []) if (Math.hypot(x - circles[i], z - circles[i + 1]) < circles[i + 2] + 0.28) return false; return true; };
const spots = Array.from({ length: e.spots() }, (_, i) => [e.spot(i, 0), e.spot(i, 1)]), [sx, sz] = spots[0], seen = new Map(), cell = (v) => Math.round(v / C);
ok(spots.length >= 5, "poné al menos 5 lugares en spot()");
for (const [i, [x, z]] of spots.entries()) ok(free(cell(x) * C, cell(z) * C), `el lugar ${i} (${x}, ${z}) está tapado, muy empinado o fuera de lo caminable`);
const todo = [[cell(sx), cell(sz)]]; seen.set(key(...todo[0]), null);
for (let q = 0; q < todo.length; q++) { const [i, j] = todo[q], y = g(i * C, j * C); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (seen.has(k) || !free((i + a) * C, (j + b) * C) || Math.abs(g((i + a) * C, (j + b) * C) - y) > 0.5) continue; seen.set(k, todo[q]); todo.push([i + a, j + b]); } }
let total = 0, wet = 0; for (let x = -63; x <= EX - 1; x += C) for (let z = -67; z <= EZ - 1; z += C) total += free(cell(x) * C, cell(z) * C);
for (const [i, j] of todo) { ok(i * C > -62 && i * C < EX - 2 && j * C > -66 && j * C < EZ - 2, `se puede salir del mapa por ${(i * C).toFixed(1)}, ${(j * C).toFixed(1)}`); if (g(i * C, j * C) < WATER - 0.35) wet++; }
ok(!wet, `se puede caminar por ${Math.round(wet * C * C)} m² de agua profunda (más de 35 cm)`);
const reach = seen.size * C * C; console.log(`se camina por ${Math.round(reach)} m², el ${((seen.size / total) * 100).toFixed(0)}% de lo libre`); ok(reach > 1400, "se camina por menos de 1400 m²"); ok(seen.size / total > 0.9, "más del 10% de lo caminable queda aislado: cerralo con walkable() o conectalo");
// Camina de verdad desde el comienzo hasta cada lugar
let s, low = 9, jump = 0; const dt = 1 / 60;
for (const [i, [x, z]] of spots.entries()) { if (!i) continue; let c = [cell(x), cell(z)]; if (!ok(seen.has(key(...c)), `no se puede llegar al lugar ${i} (${x}, ${z})`)) continue;
  const way = []; while (c) { way.push(c); c = seen.get(key(...c)); } way.reverse(); w.restart(); let k = 0, t = 0, last = w.state[1];
  while (k < way.length && t < 90) { s = w.state; const dx = way[k][0] * C - s[0], dz = way[k][1] * C - s[2], d = Math.hypot(dx, dz); if (d < 0.35) { k++; continue; } s = w.step(dt, t, dx / d, dz / d, 0, 0, 0, 0); jump = Math.max(jump, Math.abs(s[1] - last)); last = s[1]; low = Math.min(low, s[9] - g(s[8], s[10])); t += dt; }
  if (ok(k === way.length, `camino al lugar ${i}: se traba en ${s[0].toFixed(1)}, ${s[2].toFixed(1)}`)) console.log(`lugar ${i}: a ${t.toFixed(0)} s caminando`); }
ok(jump < 0.25, `salto brusco de ${jump.toFixed(2)} m`); ok(low > 0.6, `el dron baja a ${low.toFixed(2)} m del piso`);
// A ciegas en 12 direcciones desde cada lugar, y el dron cruzando el mapa
const t1 = performance.now(); let steps = 0, deep = 0;
for (const [x0, z0] of spots) for (let k = 0; k < 12; k++) { w.restart(); s = w.state; s[0] = x0; s[2] = z0; s[1] = g(x0, z0); s[8] = x0 + 1; s[9] = s[1] + 2.5; s[10] = z0; const a = (k * Math.PI) / 6, tx = x0 + Math.sin(a) * 23, tz = z0 + Math.cos(a) * 23;
  for (let i = 0; i < 600; i++) { s = w.step(dt, i * dt, Math.sin(a), Math.cos(a), 1, 1, tx, tz); steps++; if (w.wall(s[8], s[10]) < 0) deep = Math.max(deep, w.roof(s[8], s[10]) - s[9]); }
  ok(w.wall(s[0], s[2]) > 0.25 && s[0] > -62 && s[0] < EX - 2 && s[2] > -66 && s[2] < EZ - 2 && s[1] > WATER - 0.4, `corriendo desde ${x0}, ${z0} termina en ${s[0].toFixed(1)}, ${s[1].toFixed(1)}, ${s[2].toFixed(1)}`); }
fin(s, "estado"); const us = ((performance.now() - t1) / steps) * 1000; ok(deep < 1.5, `el dron se mete ${deep.toFixed(1)} m dentro de un edificio`); ok(us < 400, `cada paso tarda ${us.toFixed(0)} µs: simplificá ground/wall/roof (hasta 400)`);
// Desde la cámara, ¿el terreno tapa al mecánico?
let hidden = 0; const spotsHidden = {}; for (const [i, j] of todo) { const x = i * C, z = j * C, y = g(x, z) + 1.2; for (let d = 1.5; d < 16; d += 0.7) if (w.wall(x + Math.sin(0.6) * d, z + Math.cos(0.6) * d) > 0 && g(x + Math.sin(0.6) * d, z + Math.cos(0.6) * d) > y + d * 0.877) { hidden++; const q = `${Math.round(x / 8) * 8},${Math.round(z / 8) * 8}`; spotsHidden[q] = (spotsHidden[q] ?? 0) + 1; break; } }
const part = (hidden / seen.size) * 100; console.log(`paso: ${us.toFixed(0)} µs; dron: mínimo ${low.toFixed(2)} m del piso, ${deep.toFixed(1)} m dentro de edificios; el terreno tapa al mecánico en el ${part.toFixed(1)}% de lo caminable`);
ok(part < 4, "la cámara mira desde el sureste (+x, +z): bajá el terreno alto que queda al sur o al este de " + Object.entries(spotsHidden).sort((a, b) => b[1] - a[1]).slice(0, 4).map((q) => q[0]).join(" / "));
if (bad.length) { console.log("\nFALLA:\n- " + bad.join("\n- ")); process.exit(1); } console.log("todo bien");
