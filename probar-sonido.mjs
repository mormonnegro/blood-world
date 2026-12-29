// Los sonidos: que ninguno esté mudo, saturado o roto, y que los fondos den la vuelta sin un salto.
// Con una carpeta como dato, además los deja ahí en WAV para escucharlos.
import { readFileSync, writeFileSync } from "node:fs";
const out = process.argv[2], { instance } = await WebAssembly.instantiate(readFileSync(new URL("./web/sonido.wasm", import.meta.url)), {}), e = instance.exports, room = 48000 * 2 * 26;
e.__wasm_call_ctors?.(); const p = e.blood_alloc(room * 4, 16) >>> 0; let bad = 0;
const LOOPS = [0, 1, 14, 21, 22, 23], rms = (d) => Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length);
for (let kind = 0; kind <= 23; kind++) {
  const t0 = performance.now(), n = e.sonido_hacer(kind, p, room) >>> 0, d = new Float32Array(e.memory.buffer, p, n).slice(), sides = kind < 3 ? 2 : 1, took = performance.now() - t0;
  let peak = 0, broken = 0, step = 0; for (let i = 0; i < n; i++) { if (!Number.isFinite(d[i])) broken++; peak = Math.max(peak, Math.abs(d[i])); if (i >= sides) step = Math.max(step, Math.abs(d[i] - d[i - sides])); }
  const seam = Math.abs(d[0] - d[n - sides]), loop = LOOPS.includes(kind), why = [];
  if (n > room) why.push("no entra"); if (broken) why.push("tiene números rotos"); if (peak < 0.05) why.push("está mudo"); if (peak > 1) why.push("satura");
  if (loop && seam > step) why.push("salta al dar la vuelta"); if (!loop && kind > 2 && Math.abs(d[n - 1]) > 0.01) why.push("se corta de golpe");
  // Un fondo no puede tener un agujero: cada medio segundo tiene que sonar algo
  if (kind > 20) { for (let i = 0; i + 24000 <= n; i += 24000) if (rms(d.subarray(i, i + 24000)) < 0.004) { why.push("se queda callado a los " + i / 48000); break; } }
  if (why.length) bad++;
  console.log(`${why.length ? "FALLA" : "bien "} ${String(kind).padStart(2)} | ${(n / sides / 48000).toFixed(2)} s | pico ${peak.toFixed(2)} | fuerza ${rms(d).toFixed(3)} | ${took.toFixed(0)} ms ${why.join(", ")}`);
  if (out) { const b = Buffer.alloc(44 + n * 2); b.write("RIFF"); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(sides, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000 * sides, 28); b.writeUInt16LE(2 * sides, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))), 44 + i * 2); writeFileSync(`${out}/${kind}.wav`, b); }
}
// Las voces grabadas que nombra puente.js tienen que estar
for (const [, x] of readFileSync(new URL("./web/puente.js", import.meta.url), "utf8").match(/TAKES = \{.*?\}/s)[0].matchAll(/"([a-z]+-\d)"/g)) { let size = 0; try { size = readFileSync(new URL(`./web/voces/zombie-${x}.mp3`, import.meta.url)).length; } catch {} if (size < 1000) { bad++; console.log("FALLA falta la voz " + x); } }
if (bad) process.exit(1); console.log("todo bien");
