// Compone una pista con sonido.wasm sin frenar la página.
const ROOM = 48000 * 2 * 26;
let e, p;
onmessage = async ({ data: kind }) => {
  if (!e) { const { instance } = await WebAssembly.instantiate(await (await fetch("./sonido.wasm")).arrayBuffer(), {}); e = instance.exports; e.__wasm_call_ctors?.(); p = e.blood_alloc(ROOM * 4, 16) >>> 0; }
  const n = e.sonido_hacer(kind, p, ROOM) >>> 0, d = new Float32Array(e.memory.buffer, p, n).slice();
  postMessage(d, [d.buffer]);
};
