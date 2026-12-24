import { readFileSync } from "node:fs";
import assert from "node:assert";
import { open } from "./web/motor.js";
const { instance } = await WebAssembly.instantiate(readFileSync(new URL("./web/robots.wasm", import.meta.url)), { env: new Proxy({}, { get: () => () => 0 }) });
const m = open(instance);
const UNITS = ["Galgo", "Mastín", "Mula", "Colibrí", "Avispa", "Cóndor"], STYLES = ["bloques", "caricatura", "low-poly", "militar", "laboratorio"];
const table = {};
for (let k = 0; k < 6; k++) for (let e = 0; e < 5; e++) {
  const id = `${UNITS[k]} ${STYLES[e]}`, t0 = performance.now(), d = m.build(k, e), ms = performance.now() - t0;
  assert(d.length > 0 && d.length % 24 === 0, id);
  const parts = m.pose(k, e, 0, 0, 0).length / 16;
  for (let i = 0; i < d.length; i += 8) {
    for (let j = 0; j < 8; j++) if (!Number.isFinite(d[i + j])) assert.fail(id + ": geometría con NaN");
    if (Math.abs(Math.hypot(d[i + 3], d[i + 4], d[i + 5]) - 1) > 1e-3) assert.fail(id + ": normal no unitaria");
    if (!(d[i + 7] < parts && d[i + 6] < 10)) assert.fail(id + ": pieza o material inválido");
  }
  let slip = 0;
  if (k < 3) {
    const L2 = m.shin(k, e), F = m.foot(k, e), v = m.travel(k, e), n = 200;
    const foot = (P, i) => { const o = (7 + i) * 16; return [P[o + 13] - P[o + 5] * L2, P[o + 14] - P[o + 6] * L2]; };
    for (let s = 0; s < n; s++) {
      const a = m.pose(k, e, 1, s / n, 1).slice(), b = m.pose(k, e, 1, (s + 1) / n, 1).slice();
      for (let i = 0; i < 4; i++) {
        const [ya, za] = foot(a, i), [, zb] = foot(b, i), c = (s / n + (i === 0 || i === 3 ? 0 : 0.5)) % 1;
        assert(ya - F > -0.002, id + ": pata bajo el piso");
        if (c < 0.55) slip = Math.max(slip, Math.abs(zb - za + v / n), Math.abs(ya - F));
      }
    }
    assert(slip < 0.002, `${id}: la pata patina ${slip}`);
  }
  (table[UNITS[k]] ??= {})[STYLES[e]] = d.length / 24;
  if (ms > 150) console.log(`${id} tarda ${ms.toFixed(0)} ms en armarse`);
}
console.log("Triángulos por modelo"); console.table(table);
const before = m.memory();
for (let i = 0; i < 60000; i++) m.pose(i % 6, i % 5, i / 60, i / 90, 1);
for (let i = 0; i < 6; i++) m.build(i, 4);
assert.equal(m.memory(), before, "pierde memoria");
console.log("Todo bien: sin NaN, sin patas que patinen, memoria estable en", (before / 1e6).toFixed(1), "MB");
