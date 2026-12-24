// El ajuste automático de calidad en teléfonos: simula pantallas a distintas velocidades, sin dibujar.
import { readFileSync } from "node:fs";
const code = readFileSync(new URL("./web/robots.wasm", import.meta.url));
let bad = 0;
// cost: cuánto tarda un cuadro según la nitidez y el escalón; cap: el mínimo que permite la pantalla
async function phone(name, cost, cap, good, coarse = true) {
  const env = new Proxy({}, { get: (_, k) => () => (k === "page_fine_pointer" && !coarse ? 1 : 0) });
  const { instance } = await WebAssembly.instantiate(code, { env }), e = instance.exports; e.__wasm_call_ctors?.();
  const w = e.blood_alloc(e.world_size(), 16) >>> 0; new Uint8Array(e.memory.buffer, w, e.world_size()).fill(0);
  e.world_start(w, 1, e.blood_alloc(256, 16), 0);
  let now = 1000; const peek = (i) => e.world_peek(w, 1, i);
  for (let i = 0; i < 1500; i++) { e.world_frame(w, 1, now, 390, 780, 3, 1); now += Math.max(cap, cost(peek(19), peek(31))); }
  const r = { liviano: peek(30), nitidez: +peek(19).toFixed(2), escalon: peek(31) }, ok = good(r); if (!ok) bad++;
  console.log(ok ? "ok " : "MAL", name, JSON.stringify(r));
}
await phone("rápido, 60 por segundo: no cambia nada", () => 8, 16.7, (r) => r.liviano === 1 && r.nitidez === 1.5 && !r.escalon);
await phone("pantalla limitada a 30: conserva la nitidez", () => 12, 33.3, (r) => r.nitidez === 1.5 && !r.escalon);
await phone("un poco lento: baja la nitidez y ahí se queda", (q) => 8 + 10 * q, 16.7, (r) => r.nitidez > 1.2 && r.nitidez < 1.5 && !r.escalon);
await phone("lento: también saca detalle", (q, t) => (t ? 8 : 18) + 10 * q, 16.7, (r) => r.escalon === 1 && r.nitidez > 0.8);
await phone("muy lento: llega al mínimo", (q) => 40 + 5 * q, 16.7, (r) => r.escalon === 1 && r.nitidez < 0.72);
await phone("compu: gráficos completos", () => 8, 16.7, (r) => r.liviano === 0 && r.nitidez === 1.6, false);
console.log(bad ? `FALLAN ${bad}` : "todo bien"); process.exit(bad ? 1 : 0);
