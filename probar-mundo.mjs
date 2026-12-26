import { readFileSync } from "node:fs";
import assert from "node:assert";
import { openWorld } from "./web/mundo.js";
const { instance } = await WebAssembly.instantiate(readFileSync(new URL("./web/robots.wasm", import.meta.url)), { env: new Proxy({}, { get: () => () => 0 }) });
const w = openWorld(instance), KINDS = 29, HOUSE = 56;
const ok = (a, id) => { for (const x of a) if (!Number.isFinite(x)) assert.fail(id + ": valor inválido"); return a; };
const tri = [];
for (let k = 0; k < KINDS; k++) { const d = ok(w.prop(k), "objeto " + k); assert(d.length && d.length % 24 === 0); tri.push(d.length / 24); }
console.log("triángulos por objeto:", tri.join(" "));
const list = ok(w.scatter(), "objetos"), count = {}, circles = ok(w.solids(), "choques");
for (let i = 0; i < list.length; i += 9) count[list[i]] = (count[list[i]] ?? 0) + 1;
console.log("objetos:", JSON.stringify(count), "| pasto:", ok(w.grass(), "pasto").length / 6);
assert(list.length / 9 <= 2000 && circles.length + 3 <= 6000, "no entran en la memoria reservada");
assert(count[15] === 3, "faltan estatuas"); assert(count[14] + count[20] <= 32, "demasiados fuegos");
for (let i = 0; i < list.length; i += 9) if (list[i] < HOUSE) assert(w.wall(list[i + 1], list[i + 3]) > 0, `objeto ${list[i]} dentro de un edificio en ${list[i + 1]}, ${list[i + 3]}`);
w.setSolid(circles);
// Todas las calles se comunican: se inunda el mapa desde el campamento y se mira adónde se llega.
const free = (x, z) => { if (!w.walkable(x, z, 0.28) || w.ground(x, z) < -0.35) return false; for (let i = 0; i < circles.length; i += 3) if (Math.hypot(x - circles[i], z - circles[i + 1]) < circles[i + 2] + 0.28) return false; return true; };
const C = 0.4, key = (i, j) => i * 1000 + j, seen = new Set(), [sx, , sz] = w.state, todo = [[Math.round(sx / C), Math.round(sz / C)]];
assert(free(sx, sz), "arranca trabado");
while (todo.length) { const [i, j] = todo.pop(), k = key(i + 300, j + 300); if (seen.has(k) || !free(i * C, j * C)) continue; seen.add(k); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
const near = (x, z) => { for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (seen.has(key(Math.round(x / C) + a + 300, Math.round(z / C) + b + 300))) return true; return false; };
for (const [name, x, z] of [["avenida", 0, 12], ["baldío", -11.75, 25], ["plaza", 5, -8], ["palacio", 0, -38], ["calle oeste", -22, -20], ["calle este", 22, 20], ["noroeste", -22, -50], ["noreste", 22, -50], ["suroeste", -22, 47], ["sureste", 22, 47], ["borde oeste", -35, 4], ["borde este", 35, 4]]) assert(near(x, z), "no se puede llegar a: " + name);
let total = 0; for (let x = -38; x <= 38; x += C) for (let z = -53; z <= 50; z += C) total += free(x, z);
console.log(`se camina por ${Math.round(seen.size * C * C)} m², el ${(seen.size / total * 100).toFixed(1)}% de lo libre`); assert(seen.size / total > 0.97, "quedan rincones encerrados");
// Va del campamento a la escalinata del palacio.
const px = w.path; let t = 0, s, jump = 0, low = 9, last = w.state[1]; const dt = 1 / 60;
while (t < 60) {
  s = w.state; const dx = px(s[2] - 2) - s[0]; if (s[2] < -38) break;
  s = ok(w.step(dt, t, dx / Math.hypot(dx, 2), -2 / Math.hypot(dx, 2), 0, 0, 0, 0), "estado");
  jump = Math.max(jump, Math.abs(s[1] - last)); last = s[1]; low = Math.min(low, s[9] - w.ground(s[8], s[10])); t += dt;
}
assert(s[2] < -38, `se trabó en x=${s[0].toFixed(1)} z=${s[2].toFixed(1)}`); assert(jump < 0.25, "salto brusco " + jump); assert(low > 0.8, "el dron toca el piso " + low);
console.log(`recorrido completo en ${t.toFixed(1)} s; dron a ${low.toFixed(2)} m del piso como mínimo`);
// Corriendo a ciegas en 16 direcciones no se atraviesan paredes, no se sale del mapa ni se cae al cráter.
for (let k = 0; k < 16; k++) for (const [x0, z0] of [[0, 31], [-3.6, 20], [6, -6], [-22, -36], [22, 34], [-34, 4]]) {
  w.restart(); s = w.state; s[0] = x0; s[2] = z0; s[1] = w.ground(x0, z0);
  for (let i = 0; i < 900; i++) { s = w.step(dt, i * dt, Math.sin(k * Math.PI / 8), Math.cos(k * Math.PI / 8), 1, 0, 0, 0); assert(w.wall(s[0], s[2]) > 0.27 && Math.abs(s[0]) <= 38 && s[2] >= -53 && s[2] <= 50 && s[1] > -0.6, `desde ${x0},${z0} dirección ${k} terminó en ${[...s.slice(0, 3)]}`); }
}
// El dron cruza las manzanas por arriba: ida y vuelta sobre los edificios.
let deep = 0;
for (const [x0, z0, tx, tz] of [[0, 14, -22, 16], [0, 14, 22, 18], [-22, 46, 0, 46], [0, -37, 0, -58], [22, -24, 38, -24]]) {
  w.restart(); s = w.state; s[0] = x0; s[2] = z0; s[1] = w.ground(x0, z0); s[8] = x0 + 1; s[9] = s[1] + 2.5; s[10] = z0;
  for (let i = 0; i < 1500; i++) { s = w.step(dt, i * dt, 0, 0, 0, i < 800 ? 1 : 0, tx, tz); if (w.wall(s[8], s[10]) < 0) deep = Math.max(deep, w.roof(s[8], s[10]) - s[9]); if (i === 799) assert(Math.hypot(s[8] - tx, s[10] - tz) < 2, `el dron no llega a ${tx},${tz}: ${s[8].toFixed(1)},${s[9].toFixed(1)},${s[10].toFixed(1)}`); }
  assert(Math.hypot(s[8] - s[0], s[10] - s[2]) < 4, "el dron no vuelve");
}
console.log("el dron se mete como máximo", Math.max(0, deep).toFixed(1), "m dentro de un edificio al cruzarlo");
assert(deep < 1.5, "el dron atraviesa edificios");
// Los pies no patinan ni se hunden
let slip = 0;
for (const run of [0, 1]) { const duty = 0.46 - 0.1 * run, v = (0.78 + 0.16 * run) / duty;
  for (let i = 0; i < 200; i++) { const f = (P) => { const o = 8 * 16; return [P[o + 13] - P[o + 5] * 0.45, P[o + 14] - P[o + 6] * 0.45]; };
    const [ya, za] = f(w.heroPose(1, i / 200, 1, run).slice()), [, zb] = f(w.heroPose(1, (i + 1) / 200, 1, run).slice()), c = (i / 200 + 0.25) % 1;
    assert(ya > 0.075, "pie hundido"); if (c < duty - 0.01) slip = Math.max(slip, Math.abs(zb - za + v / 200), ya - 0.08); } }
console.log("los pies patinan como máximo", (slip * 1000).toFixed(1), "mm"); assert(slip < 0.02);

// El mecánico nuevo: con el pie apoyado, el talón o la punta quedan quietos respecto del piso.
{
  const e = instance.exports, p = e.blood_alloc(1024, 16) >>> 0;
  const bones = (f, run) => { e.world_bones(f, 1, run, p, 256); return new Float32Array(e.memory.buffer, p, 256).slice(); };
  let worst = 0, sunk = 0;
  for (const run of [0, 0.65, 1]) { const v = 1.05 + 1.6 * run + 1.35 * run * run, duty = (0.62 + 0.41 * run - 0.15 * run * run) / v, N = 240;
    const sole = (f, z) => { const b = bones(f % 1, run), o = 13 * 16; return [b[o + 13] - b[o + 5] * 0.09 + b[o + 9] * z, b[o + 14] - b[o + 6] * 0.09 + b[o + 10] * z]; };
    for (let i = 0; i < N; i++) { const c = (i / N + 0.25) % 1, k = c / duty; if (k > 0.97 || k < 0.03 || Math.abs(k - 0.3) < 0.02) continue;
      const z = k < 0.3 ? -0.085 : 0.115, [y0, z0] = sole(i / N, z), [, z1] = sole((i + 1) / N, z);
      worst = Math.max(worst, Math.abs(z1 - z0 + v / N) * N / v); sunk = Math.max(sunk, Math.abs(y0)); } }
  console.log(`mecánico: patina ${(worst * 100).toFixed(1)}% del paso, separación del piso ${(sunk * 1000).toFixed(1)} mm`);
  assert(worst < 0.12 && sunk < 0.012);
}
