// Compone una pista con sonido.wasm sin frenar la página.
onmessage = async ({ data: kind }) => {
  const { instance } = await WebAssembly.instantiate(await (await fetch("./sonido.wasm")).arrayBuffer(), {}), e = instance.exports, room = 48000 * 2 * 26;
  e.__wasm_call_ctors?.();
  const p = e.blood_alloc(room * 4, 16) >>> 0, n = e.sonido_hacer(kind, p, room) >>> 0, d = new Float32Array(e.memory.buffer, p, n).slice();
  postMessage(d, [d.buffer]);
};
