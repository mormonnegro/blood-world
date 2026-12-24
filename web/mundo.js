// Lo usan las pruebas: puente con la parte de Blood que arma el mapa y mueve al mecánico y al dron.
export function openWorld(instance) {
  const e = instance.exports;
  // Las vistas se rearman si la memoria creció.
  const buffer = (n) => { const p = e.blood_alloc(n * 4, 16) >>> 0; if (!p) throw new Error("sin memoria"); return { p, n, get f() { return new Float32Array(e.memory.buffer, p, n); } }; };
  const fill = (call, guess = 1 << 18) => {
    for (let cap = guess; ; ) {
      const b = buffer(cap), n = call(b.p, cap) >>> 0, out = n <= cap ? b.f.slice(0, n) : null;
      e.blood_free(b.p, cap * 4);
      if (out) return out;
      cap = n;
    }
  };
  const state = buffer(17), pose = buffer(256);
  let solid = buffer(3), solidN = 0;
  e.start(state.p, state.n);
  return {
    terrain: (nx, nz, x0, z0, cell) => fill((p, n) => e.terrain(nx, nz, x0, z0, cell, p, n), nx * nz * 4),
    scatter: () => fill((p, n) => e.scatter(p, n)),
    grass: () => fill((p, n) => e.grass(p, n)),
    prop: (kind) => fill((p, n) => e.prop(kind, p, n)),
    hero: () => fill((p, n) => e.hero(p, n)),
    heroPose(t, phase, amt, run) { const n = e.hero_pose(t, phase, amt, run, pose.p, pose.n); return pose.f.subarray(0, n * 16); },
    solids: () => fill((p, n) => e.solids(p, n)),
    ground: (x, z) => e.ground(x, z), wall: (x, z) => e.wall(x, z), roof: (x, z) => e.roof(x, z), walkable: (x, z, r) => !!e.walkable(x, z, r),
    path: (z) => e.path(z),
    setSolid(list) { solid = buffer(Math.max(3, list.length)); solid.f.set(list); solidN = list.length; },
    restart() { e.start(state.p, state.n); },
    get state() { return state.f; },
    step(dt, t, mx, mz, run, scout, tx, tz) { e.step(state.p, state.n, solid.p, solidN, dt, t, mx, mz, run, scout, tx, tz); return state.f; },
  };
}
