// Puente con el módulo de Blood.
export function open(instance) {
  const e = instance.exports;
  e.__wasm_call_ctors?.();
  const poseCap = 16 * 16;
  const posePtr = e.blood_alloc(poseCap * 4, 16) >>> 0;
  return {
    build(model, style) {
      for (let cap = 1 << 20; ; ) {
        const p = e.blood_alloc(cap * 4, 16) >>> 0;
        if (!p) throw new Error("sin memoria para el modelo");
        const n = e.build(model, style, p, cap) >>> 0;
        const out = n <= cap ? new Float32Array(e.memory.buffer, p, n).slice() : null;
        e.blood_free(p, cap * 4);
        if (out) return out;
        cap = n;
      }
    },
    // La vista vale hasta la próxima llamada.
    pose(model, style, t, phase, amt) {
      const parts = e.pose(model, style, t, phase, amt, posePtr, poseCap);
      return new Float32Array(e.memory.buffer, posePtr, parts * 16);
    },
    travel: (model, style) => e.travel(model, style),
    shin: (model, style) => e.shin(model, style),
    foot: (model, style) => e.foot(model, style),
    memory: () => e.memory.buffer.byteLength,
  };
}
