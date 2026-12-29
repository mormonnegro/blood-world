// Un jugador automático juega la aventura con los mapas ya compilados: junta, pelea, vuelve, levanta talleres, se hace equipo
// y se lo pone, sale a dos lugares distintos, se le corta la página a la mitad y sigue. Sin dibujar. Usa los mismos botones y la misma palanca que un dedo.
import { readFileSync } from "node:fs";
import assert from "node:assert";
import { openWorld } from "./web/mundo.js";

const BASE = 1, OUT = 2, DOGS = 64, DOG = 16, THINGS = 1408, THING = 8, DEAD = 5, YAW = 0.6, HOME = [86, 700];
// Números del catálogo (nucleo/src/catalogo.blood): lugar y materiales de lo que va a fabricar, en orden
const SELVA = 3, PUERTO = 9, NAMES = { 0: "valle", [SELVA]: "selva", [PUERTO]: "puerto" };
const GOALS = [
  [301, "el cofre", SELVA, { 0: 2, 1: 6 }], [300, "el banco", SELVA, { 0: 6, 1: 4 }], [1, "el chaleco", SELVA, { 0: 8, 2: 2 }], [77, "el machete", SELVA, { 0: 4, 7: 1 }],
  [302, "la estación", SELVA, { 0: 3, 2: 4, 3: 3 }], [304, "el telar", SELVA, { 1: 8, 2: 2, 7: 2 }], [5, "la capucha del cazador", SELVA, { 7: 5, 1: 2 }], [226, "un señuelo", SELVA, { 0: 2, 2: 1, 3: 1 }],
  [105, "el cañón del dron", PUERTO, { 0: 6, 9: 4, 2: 4, 3: 2 }],
];
const KINDS = 36, OWNED = 720, WORN = 848, WHERE = 858, BOOSTS = 868, SLOTS = 976, SACK = 24;
// Ojo: world_quest usa del 1000 al 1007 para otras cosas, así que los lugares 12 a 15 no se pueden mirar desde acá
const inBag = (k) => k > 30 ? 169 + k : k < 4 ? 8 + k : k === 4 ? 608 : 880 + k, inChest = (k) => k > 30 ? 177 + k : k < 4 ? 12 + k : k === 4 ? 609 : 912 + k, every = [...Array(KINDS).keys()];
const have = (p, k) => p.g(inBag(k)) + p.g(inChest(k)), done = (p, id) => id >= 303 ? p.g(860 + id - 300) : id >= 300 ? p.g(id - 284) : id >= 200 ? have(p, id - 200) : p.g(OWNED + id);
const module = {}, chart = {}, woods = {}, steps = new Set(), noises = {}, cards = []; // cards: los capítulos (7) y el final (8) que se fueron mostrando
let free = ""; // "&libre=1" abre el sandbox en vez de la campaña
let partida = "", refugio = "", saves = 0, longest = 0;

async function visit(map, first, mouse = 0, from = "") {
  module[map] ??= await WebAssembly.compile(readFileSync(new URL(map === "centro" ? "./web/robots.wasm" : `./web/mapas/${map}.wasm`, import.meta.url)));
  let e, page, went = null; const layers = [], maps = {};
  const read = (p, n) => new TextDecoder().decode(new Uint8Array(e.memory.buffer, p, n).slice());
  const own = {
    page_save: (p, n) => { partida = read(p, n); saves++; longest = Math.max(longest, partida.length); },
    page_shelter: (p, n) => { refugio = read(p, n); assert(refugio.length < 1300, "el refugio no entra"); },
    page_picture: (k, w, h, p, n) => { layers[k] = [w, h, n]; }, page_chart: (i, n, x, y, turn, across, p, m) => { const q = [...new Float32Array(e.memory.buffer, p, m)]; maps[read(i, n)] = { x, y, across, marks: Array.from({ length: m / 6 }, (_, k) => q.slice(k * 6, k * 6 + 6)) }; },
    page_go: (p, n) => { went = read(p, n); }, page_fine_pointer: () => mouse, page_text: (i, n, q, m) => { if (read(i, n) === "kit-say") page.said = read(q, m); }, page_html: (i, n, q, m) => { if (read(i, n) === "what") page.what = read(q, m); if (read(i, n) === "seeds") page.seeds = read(q, m); if (read(i, n) === "names") page.names = read(q, m); }, page_class: (i, n, q, m) => { if (read(i, n) === "what") page.named = read(q, m) !== "off"; if (read(i, n) === "seeds") page.picking = read(q, m) !== "off"; }, page_cursor: (k) => { page.cursor = k; }, gl_buffer: () => 1, gl_layout: () => 1,
    page_noise: (k, loud, side, rate) => { assert(loud > 0 && loud < 1.5 && Math.abs(side) <= 1 && rate > 0.5 && rate < 2.2, "sonido raro: " + [k, loud, side, rate]); noises[k] = (noises[k] ?? 0) + 1; },
    page_bed: (k, loud, side) => { assert(loud >= 0 && loud < 1.2 && Math.abs(side) <= 1, "fondo raro: " + [k, loud, side]); if (loud > 0.1) noises[k] = (noises[k] ?? 0) + 1; },
  };
  const instance = await WebAssembly.instantiate(module[map], { env: new Proxy(own, { get: (o, k) => o[k] ?? (() => 0) }) });
  e = instance.exports; e.__wasm_call_ctors?.();
  const w = e.blood_alloc(e.world_size(), 16) >>> 0; new Uint8Array(e.memory.buffer, w, e.world_size()).fill(0);
  const text = e.blood_alloc(4096, 16) >>> 0;
  const put = (s) => { const b = new TextEncoder().encode(s); new Uint8Array(e.memory.buffer, text, 4096).set(b); return b.length; };
  if (partida) assert(e.world_load(w, 1, text, put(partida)) === 1, "no entendió su propia partida: " + partida);
  if (refugio) assert(e.world_shelter(w, 1, text, put(refugio)) === (map === "valle" ? (refugio.length - 1) / (refugio[0] === "2" ? 5 : 4) : e.world_fort(w, 1, 0)), "no entendió su propio refugio: " + refugio);
  e.world_start(w, 1, text, put(`juego=1&liviano=1${free}${from}${first ? "&primera=1" : ""}`));
  let now = 1000;
  page = {
    layers, maps, g: (i) => e.world_quest(w, 1, i), s: (i) => e.world_peek(w, 1, i), went: () => went,
    tell: (kind, x, y, n, s = "") => e.world_event(w, 1, kind, x, y, n, text, put(s)),
    press: (id) => page.tell(8, 0, 0, 0, id), fort: (i) => e.world_fort(w, 1, i), go: (x, z) => { e.world_go(w, 1, text, put(`juego=1&x=${x}&z=${z}&zoom=17`)); for (let i = 0; i < 90; i++) page.frame(); },
    frame: () => { e.world_frame(w, 1, now, 390, 800, 2, 1); now += 1000 / 60; if (page.g(1000) === 7 || page.g(1000) === 8) { cards.push(page.g(1000)); page.press("close"); } },
  };
  page.tell(14, HOME[0], HOME[1], 0); page.frame();
  // La bienvenida, solo al empezar de cero. El que prueba el mouse va sin misiones
  if (page.g(1000) === 6) { assert(!partida || page.g(877) === 0); page.press(mouse ? "solo" : "begin"); page.frame(); assert.equal(page.g(1000), 0); assert.equal(page.g(877), mouse ? 12 : 0); }
  steps.add(page.g(877));
  if (!chart[map]) {
    // Para orientarse: un mapa de por dónde se puede caminar, cada medio metro
    const q = openWorld(await WebAssembly.instantiate(module[map], { env: new Proxy({}, { get: () => () => 0 }) }));
    const c = q.solids(), open = new Map();
    chart[map] = (i, j) => {
      const k = i * 1000 + j; if (open.has(k)) return open.get(k);
      const x = i / 2, z = j / 2; let ok = q.walkable(x, z, 0.3);
      for (let n = 0; ok && n < c.length; n += 3) if (Math.hypot(x - c[n], z - c[n + 1]) < c[n + 2] + 0.36) ok = false;
      if (ok) { const a = q.ground(x + 0.3, z) - q.ground(x - 0.3, z), b = q.ground(x, z + 0.3) - q.ground(x, z - 0.3); if (a * a + b * b > 0.4) ok = false; }
      open.set(k, ok); return ok;
    };
  }
  if (!woods[map]) {
    const q = openWorld(await WebAssembly.instantiate(module[map], { env: new Proxy({}, { get: () => () => 0 }) })), l = q.scatter(), kinds = map === "valle" ? [0, 1, 2, 3, 17, 48] : map === "selva" ? [41, 44] : [0, 1, 2, 3, 17];
    woods[map] = []; for (let i = 0; i < l.length; i += 9) if (kinds.includes(l[i]) && l[i + 8] > 0 && l[i + 8] < 1 && l[i + 5] > 0.6) woods[map].push([l[i + 1], l[i + 3], l[i + 8]]);
  }
  page.trees = woods[map];
  // Los aparatos de la campaña también chocan
  const masts = Array.from({ length: page.g(2204) }, (_, i) => [page.g(2352 + i * 6), page.g(2353 + i * 6)]);
  page.free = (i, j) => chart[map](i, j) && !masts.some((q) => Math.hypot(i / 2 - q[0], j / 2 - q[1]) < 0.9); page.landing = [page.s(0), page.s(2)];
  return page;
}
function route(p, x, z) {
  const start = [Math.round(p.s(0) * 2), Math.round(p.s(2) * 2)], goal = [Math.round(x * 2), Math.round(z * 2)], from = new Map([[start[0] * 1000 + start[1], null]]), todo = [start];
  for (let n = 0; n < todo.length && n < 60000; n++) {
    const [i, j] = todo[n];
    if (Math.abs(i - goal[0]) + Math.abs(j - goal[1]) < 2) { const path = []; let k = i * 1000 + j; while (k !== null) { const a = Math.round(k / 1000), b = k - a * 1000; path.unshift([a / 2, b / 2]); k = from.get(k); } return path; }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) * 1000 + j + b; if (!from.has(k) && p.free(i + a, j + b)) { from.set(k, i * 1000 + j); todo.push([i + a, j + b]); } }
  }
  return null;
}
let held = false;
function steer(p, dx, dz, run) {
  const d = Math.hypot(dx, dz); if (d < 0.01) return;
  const a = -(Math.sin(YAW) * dx + Math.cos(YAW) * dz) / d, b = (Math.cos(YAW) * dx - Math.sin(YAW) * dz) / d, r = run ? 64 : 46;
  if (!held) { p.tell(1, ...HOME, 8 + 16); held = true; }
  p.tell(2, HOME[0] + b * r, HOME[1] - a * r, 8 + 16);
}
const still = (p) => { if (held) p.tell(3, 0, 0, 8 + 16); held = false; };
const dogs = (p) => Array.from({ length: p.g(41) }, (_, i) => { const at = DOGS + i * DOG; return { i, x: p.g(at), z: p.g(at + 1), what: p.g(at + 5), looted: p.g(at + 15), d: Math.hypot(p.g(at) - p.s(0), p.g(at + 1) - p.s(2)) }; });
const load = (p) => every.reduce((n, k) => n + p.g(inBag(k)), 0), FULL = 32;
const tally = { segundos: 0, golpes: 0, tiros: 0, caidas: 0, salidas: 0, juntadas: 0, perros: 0, talados: 0, cajas: 0, caidas_al_piso: 0, equipo: 0 };
// Camina hasta un punto; si se le viene un perro encima, pelea. Devuelve si llegó
function go(p, x, z, stop, run = false) {
  let path = route(p, x, z), k = 0, stuck = 0; if (!path) return false;
  for (let n = 0; n < 60 * 90; n++) {
    if (p.g(5) || p.went()) { still(p); return false; }
    const near = dogs(p).filter((q) => q.what !== DEAD && q.what !== 6) /* 6: el guardián dormido */.sort((a, b) => a.d - b.d)[0];
    if (near?.d < 11 && near.what === 2 && p.g(4) >= 1 && p.g(31) <= 0) { p.press("shoot"); tally.tiros++; }
    if (near?.d < 3 && p.g(3) <= 0) { p.press("hit"); tally.golpes++; }
    // En pleno tarascón se corre para atrás
    if (near?.d < 2.6 && near.what === 3) steer(p, p.s(0) - near.x, p.s(2) - near.z, true);
    else if (near?.d < 5 && near.what >= 2) { near.d > 1.7 ? steer(p, near.x - p.s(0), near.z - p.s(2), false) : still(p); path = null; }
    else {
      if (!path) { path = route(p, x, z); k = 0; if (!path) return false; }
      if (Math.hypot(x - p.s(0), z - p.s(2)) < stop) { still(p); p.frame(); return true; }
      while (k < path.length - 1 && Math.hypot(path[k][0] - p.s(0), path[k][1] - p.s(2)) < 0.6) k++;
      steer(p, path[k][0] - p.s(0), path[k][1] - p.s(2), run);
    }
    const was = [p.s(0), p.s(2)]; p.frame(); tally.segundos += 1 / 60;
    stuck = Math.hypot(p.s(0) - was[0], p.s(2) - was[1]) < 0.002 ? stuck + 1 : 0;
    if (stuck > 120) { path = route(p, x, z); k = 0; stuck = 0; if (n > 60 * 60) return false; }
    for (let i = 0; i < 3; i++) assert(Number.isFinite(p.s(i)), "posición inválida");
  }
  return false;
}
// Tala con el botón de usar, un solo toque por árbol, hasta tener la leña que falta
function chop(p, wants) {
  const skip = new Set();
  while (wants(1) && load(p) < FULL && !p.g(5) && p.g(1) > 45) {
    const to = p.trees.filter((t) => !skip.has(t)).sort((a, b) => Math.hypot(a[0] - p.s(0), a[1] - p.s(2)) - Math.hypot(b[0] - p.s(0), b[1] - p.s(2)))[0]; if (!to) return;
    skip.add(to); let at = null;
    for (let k = 0; k < 12 && !at; k++) { const x = to[0] + Math.sin(k / 2) * (to[2] + 0.9), z = to[1] + Math.cos(k / 2) * (to[2] + 0.9); if (p.free(Math.round(x * 2), Math.round(z * 2)) && route(p, x, z)) at = [x, z]; }
    if (!at || !go(p, ...at, 0.5)) continue;
    p.frame(); if (p.g(26) !== 5) continue;
    const logs = () => Array.from({ length: 24 }, (_, i) => 512 + i * 4).filter((at) => p.g(at + 2) > 0.5), had = p.g(9), were = logs().length, [pace, less] = p.g(WORN + 5) === 78 ? [0.34, 1] : [0.45, 0], blows = (p.g(16) ? 3 : 5) - less, before = p.g(42); p.press("use");
    const wait = (n, done) => { for (let i = 0; i < n && !done() && !p.g(5); i++) { p.frame(); tally.segundos += 1 / 60; } };
    wait(400, () => logs().length > were); if (logs().length === were) continue;
    tally.talados++; const took = (p.g(42) - before) / 60; assert(took > (blows - 1) * pace && took < blows * (pace + 0.15), "tardó en talar " + took);
    assert.equal(p.g(9), had, "la leña fue sola a la mochila"); wait(170, () => false);
    for (const at of logs()) if (load(p) < FULL && p.g(at + 2) > 0.5) go(p, p.g(at), p.g(at + 1), 0.8);
    p.frame(); assert(p.g(5) || p.g(9) > had || dogs(p).some((q) => q.what >= 1 && q.what < 5), "no pudo levantar la leña");
  }
}
// Revisa las cajas de este lugar: se para al lado, toca el botón y espera la barrita
const BOXES = 1152, BOX = 6, boxes = (p) => Array.from({ length: p.g(1224) }, (_, i) => ({ i, x: p.g(BOXES + i * BOX), z: p.g(BOXES + 1 + i * BOX), open: p.g(BOXES + 3 + i * BOX) }));
// Lo que hay en el piso, y lo que cayó de alguna caja, un perro o un premio (campo 7)
const floor = (p) => Array.from({ length: p.g(40) }, (_, i) => THINGS + i * THING).filter((at) => !p.g(at + 4)).map((at) => ({ at, i: (at - THINGS) / THING, x: p.g(at), z: p.g(at + 1), what: p.g(at + 2), many: p.g(at + 3), from: p.g(at + 7) }));
const settle = (p) => { for (let i = 0; i < 34; i++) { p.frame(); tally.segundos += 1 / 60; } };
// Lo que acaba de caer quedó separado, cerca y donde se llega
function fell(p, was, x, z) {
  const now = floor(p).filter((q) => q.from > 0 && !was.some((o) => o.at === q.at && o.x === q.x && o.what === q.what));
  for (const q of now) {
    assert(Math.hypot(q.x - x, q.z - z) < 6, "cayó lejos: " + JSON.stringify(q)); assert(Math.hypot(q.x - p.s(0), q.z - p.s(2)) < 1.4 || route(p, q.x, q.z), "cayó donde no se llega: " + JSON.stringify(q));
    for (const o of floor(p)) if (o.at !== q.at) assert(Math.hypot(q.x - o.x, q.z - o.z) > 0.7 || q.i > o.i && Math.hypot(q.x - p.s(0), q.z - p.s(2)) < 0.1, "cayeron encimadas");
  }
  tally.caidas_al_piso += now.length; return now;
}
function rummage(p) {
  const skip = new Set();
  while (load(p) < FULL && !p.g(5) && p.g(1) > 45) {
    const b = boxes(p).filter((q) => !q.open && !skip.has(q.i)).sort((a, c) => Math.hypot(a.x - p.s(0), a.z - p.s(2)) - Math.hypot(c.x - p.s(0), c.z - p.s(2)))[0]; if (!b) return;
    skip.add(b.i); let at = null;
    for (let k = 0; k < 12 && !at; k++) { const x = b.x + Math.sin(k / 2) * 1.45, z = b.z + Math.cos(k / 2) * 1.45; if (p.free(Math.round(x * 2), Math.round(z * 2)) && route(p, x, z)) at = [x, z]; }
    if (!at || !go(p, ...at, 0.4)) continue;
    for (let i = 0; i < 20; i++) p.frame();
    if (p.g(26) !== 6) continue;
    const all = p.g(1228), b2 = p.g(27), was = floor(p), had = load(p), mine = every.map((k) => p.g(OWNED + k)); p.press("use"); p.frame(); if (p.g(1225) !== b2 + 1) continue;
    for (let i = 0; i < 130 && p.g(1225); i++) { p.frame(); tally.segundos += 1 / 60; }
    if (!p.g(BOXES + 3 + b2 * BOX)) continue;
    tally.cajas++; assert.equal(p.g(1228), all + 1); assert([22, 23].includes(p.g(28)), "la caja no dice qué había: " + p.g(28)); assert.equal(load(p), had, "la caja puso algo directo en la mochila"); assert.deepEqual(every.map((k) => p.g(OWNED + k)), mine);
    const now = fell(p, was, b.x, b.z); const own = now.filter((q) => q.from < 40); if (p.g(28) !== 26 && p.g(28) !== 20) assert.equal(own.length > 0, p.g(28) === 22);
    if (p.g(1228) === 2) { assert(now.some((q) => q.what === 202), "la segunda caja no trajo la mochila"); assert.equal(p.g(WORN + 7), 0); }
    settle(p); if (!now.length || p.g(5)) continue;
    const gear = now.find((q) => q.what >= 100); p.press("use"); p.frame();
    if (gear && p.g(gear.at + 4)) { tally.equipo++; assert.equal(p.g(OWNED + gear.what - 100), 1); assert.equal(p.g(28), 21); if (gear.what === 202) assert.equal(p.g(WORN + 7), 103, "no se puso la mochila"); }
  }
}
function gather(p, wants) {
  rummage(p);
  chop(p, wants);
  const skip = new Set();
  while (load(p) < FULL && !p.g(5) && p.g(1) > 45) {
    const list = [];
    for (let i = 0; i < p.g(40); i++) { const at = THINGS + i * THING; if (!p.g(at + 4) && !skip.has(i) && (p.g(at + 2) >= 100 || wants(p.g(at + 2)))) list.push({ i, x: p.g(at), z: p.g(at + 1), d: Math.hypot(p.g(at) - p.s(0), p.g(at + 1) - p.s(2)) }); }
    for (const q of dogs(p)) if (q.what === DEAD && !q.looted && !skip.has(100 + q.i)) list.push({ ...q, i: 100 + q.i });
    list.sort((a, b) => a.d - b.d); const to = list[0]; if (!to) return;
    const was = load(p);
    if (go(p, to.x, to.z, 0.9)) {
      const lying = floor(p); p.press("use"); p.frame();
      // Un perro: con la primera cae lo que trae y con la segunda se junta
      if (to.i >= 100 && p.g(DOGS + 15 + (to.i - 100) * DOG)) { assert.equal(load(p), was, "el perro puso algo directo en la mochila"); assert(fell(p, lying, to.x, to.z).length >= 3 || p.g(5), "del perro no cayó nada"); settle(p); p.press("use"); }
    }
    p.frame(); if (load(p) === was) skip.add(to.i); else tally.juntadas++;
  }
}

// Sin nada corre todo; con "juego", "mouse" o "campania", esa parte, para poder hacerlas a la vez
const half = process.argv[2] ?? "";
if (!half || half === "juego") {
let map = "valle", p = await visit(map), cut = false;
assert.equal(p.g(0), BASE); assert.equal(p.g(1), 100);
for (let i = 0; i < p.g(40); i++) assert.notEqual(p.g(THINGS + i * THING + 2), 1, "hay leña tirada");
const camp = p.landing;
// Junta para lo que sigue en la lista, de a dos cosas, y vuelve
const next = (p) => GOALS.filter(([id]) => !done(p, id)), missing = (p, k) => { const q = next(p).slice(0, 2); return q.length ? q.reduce((n, [, , , cost]) => n + (cost[k] ?? 0), 0) - have(p, k) : 0; };
const seen = new Set();
for (let turn = 0; turn < 60 && next(p).length; turn++) {
  if (p.g(0) === BASE) {
    gather(p, (k) => missing(p, k) > 0);
    if (!p.g(5)) {
      assert(go(p, ...camp, 1.2, true) || p.g(5), "no pudo volver al campamento");
      p.press("use"); p.frame(); assert.equal(p.g(1000), 1, "no abrió el campamento");
      for (const [id, name, , cost] of next(p)) {
        const was = every.map((k) => have(p, k)); p.press("build" + id); p.frame();
        if (!done(p, id)) { assert.deepEqual(every.map((k) => have(p, k)), was, "cobró sin hacer " + name); continue; }
        assert(every.every((k) => was[k] - have(p, k) === (cost[k] ?? 0) - (id === 200 + k ? 1 : 0)), "cobró mal " + name); assert.equal(p.g(28), 3); assert.equal(p.g(30), id);
        if (id < 200) assert(every.length && Array.from({ length: 9 }, (_, i) => p.g(WORN + i)).includes(id + 1), "no se puso " + name);
        console.log(`hizo ${name} a los ${(tally.segundos / 60).toFixed(1)} min, con ${tally.salidas} salidas`);
      }
      if (p.g(17)) { p.press("chest"); p.press("store"); assert.equal(load(p), 0, "no guardó todo"); }
      if (!next(p).length) break;
      p.press("close"); for (let i = 0; i < 1800 && p.g(1) < 90; i++) { p.frame(); tally.segundos += 1 / 60; }
      assert(p.g(1) >= 90, "el campamento no cura"); const to = next(p)[0][2]; p.press("go99"); p.press("go0"); assert.equal(p.went(), null); p.press("go" + to); map = NAMES[to]; assert.equal(p.went(), `?mapa=${map}&juego=1`); tally.salidas++;
    }
  } else {
    assert.equal(NAMES[p.g(WHERE)], map, "no sabe dónde está"); seen.add(map);
    gather(p, (k) => missing(p, k) > 0);
    if (!cut && load(p) > 3) {
      // Se cierra la página en plena salida: lo juntado sigue y no reaparece nada
      cut = true; const had = load(p); const took = floor(p).length;
      p = await visit(map); const now = floor(p).length;
      assert.equal(load(p), had, "al recargar cambió la mochila"); assert.equal(now, took, "al recargar reaparecieron cosas");
    }
    if (!p.g(5) && go(p, p.landing[0], p.landing[1], 1.2, true)) { for (let i = 0; i < 4 && p.g(1000) !== 3; i++) { p.press("use"); p.frame(); } assert.equal(p.g(1000), 3, "no ofreció volver a mano " + p.g(26)); p.press("back"); assert.equal(p.went(), "?mapa=valle&juego=1"); map = "valle"; }
  }
  if (p.g(5)) { tally.caidas++; for (let i = 0; i < 120; i++) p.frame(); assert.equal(p.g(1000), 4, "no apareció el cartel de caída"); still(p); p.press("rise"); assert.equal(p.went(), "?mapa=valle&juego=1"); map = "valle"; }
  still(p); const after = await visit(map); tally.perros = after.g(39); p = after;
}
console.log(Object.entries(tally).map(([k, v]) => `${k} ${Math.round(v)}`).join(" | "), "| guardó", saves, "veces, hasta", longest, "letras");
assert(p.g(877) >= 11, "las misiones quedaron trabadas en la " + p.g(877)); console.log("misiones: pasó por", [...steps].join(" "));
console.log("se oyó:", Object.entries(noises).map(([k, n]) => k + "x" + n).join(" ")); for (const k of [1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 22]) assert(noises[k], "nunca sonó el " + k); assert.equal(noises[15], tally.cajas, "la tapa no suena una vez por caja"); assert(noises[7] >= tally.talados && noises[6] >= tally.talados * 3, "los hachazos no suenan");
assert.deepEqual(next(p).map((q) => q[1]), [], "no llegó a hacer todo"); assert.deepEqual([...seen].sort(), ["puerto", "selva"]); assert(tally.cajas > 5, "casi no revisó cajas"); assert(cut, "no probó cortar la página"); assert(longest < 2700);
let later = await visit("valle"); for (const [id, name] of GOALS) assert(done(later, id), "se perdió " + name);
for (const [part, id] of [[0, 5], [1, 1], [5, 77], [8, 105]]) assert.equal(later.g(WORN + part), id + 1, "no lo tiene puesto: " + id);
// Se saca y se pone; el arma no se saca, se cambia; y tira el señuelo
later.press("bag"); later.frame(); later.press("off0"); assert.equal(later.g(WORN), 0, "no se sacó el casco"); { const at = () => Array.from({ length: SACK }, (_, i) => i).find((i) => later.g(SLOTS + i * 2) === 106), a = at(); assert(a !== undefined, "lo que se sacó no quedó en la mochila"); later.press("quick" + a); assert.equal(later.g(WORN), 6, "dos toques no lo ponen"); assert.equal(at(), undefined); later.press("quick100"); assert.equal(at(), a, "dos toques no lo sacan"); later.press("mv" + a + "-100"); assert.equal(later.g(WORN), 6, "arrastrar no lo pone"); later.press("mv100-" + a); assert.equal(at(), a, "arrastrar no lo saca"); later = await visit("valle"); assert.equal(at(), a, "al recargar se perdió"); } later.press("put5"); assert.equal(later.g(WORN), 6); later.press("close"); later.frame(); assert.equal(later.g(28), 19); later.press("off5"); assert.equal(later.g(WORN + 5), 78); later.press("put75"); assert.equal(later.g(WORN + 5), 76); later.press("put6"); assert.equal(later.g(WORN + 1), 2, "se puso algo que no tiene");
{ const from = Array.from({ length: 40 }, (_, i) => SACK + i).find((i) => later.g(SLOTS + i * 2) === 27); later.press("use26"); assert.equal(later.g(BOOSTS + 3), 0, "usó algo que está en el cofre"); go(later, ...camp, 1.2, true); later.press("use"); later.frame(); later.press("chest"); later.press("quick" + from); later.press("close"); const lures = later.g(906); assert(lures > 0); later.press("use26"); assert(later.g(BOOSTS + 3) > 11 && later.g(906) === lures - 1, "no tiró el señuelo"); }
}
// Con mouse: lo que está debajo se señala, un clic va y lo hace, y la barra levanta todo
if (!half || half === "mouse") {
partida = "";
const m = await visit("valle", false, 1), run = (n, done = () => false) => { for (let i = 0; i < n && !done(); i++) m.frame(); };
const seek = (kind, ok = () => true) => { for (let y = 120; y < 700; y += 12) for (let x = 6; x < 390; x += 12) { m.tell(2, x, y); m.frame(); if (m.g(1001) === kind && ok()) return [x, y]; } };
run(60); const cursors = { 1: 1, 5: 2, 7: 4, 8: 4 };
const click = (kind, long = 3, ok) => { const at = seek(kind, ok); assert(at, "no encontró qué señalar: " + kind); assert.equal(m.cursor, cursors[kind], "cursor equivocado"); m.tell(1, ...at, 0); run(long); m.tell(3, ...at, 0); m.tell(2, 1, 1); };
// Una caja: dice que no se sabe qué hay, y un clic va y la revisa
seek(8); assert(m.named && m.what.includes("sin revisar"), "no dice qué es la caja: " + m.what); click(8); run(700, () => m.g(1228) === 1); assert.equal(m.g(1228), 1, "el clic no revisó la caja"); assert.equal(load(m), 0, "la caja puso algo directo en la mochila"); run(60);
// Lo que cayó: el mouse dice qué es, y el clic agarra esa cosa y ninguna otra
{ const was = floor(m).filter((q) => q.from > 0); assert.deepEqual(was.map((q) => [q.what, q.many]).sort(), [[0, 3], [21, 1]].sort()); const fell = () => floor(m).some((q) => q.i === m.g(1002) && q.from > 0); assert(seek(1, fell), "no se puede señalar lo que cayó"); const it = floor(m).find((q) => q.i === m.g(1002)); assert(m.named && /Chatarra|Vendas/.test(m.what), "no dice qué cayó: " + m.what);
  click(1, 3, fell); run(300, () => load(m) > 0); assert.equal(load(m), it.many, "el clic agarró de más o de menos"); assert.equal(m.g(28), 1); assert.equal(floor(m).filter((q) => q.from > 0).length, 1, "el clic agarró más de una cosa"); }
click(7); run(400, () => m.g(1000) === 1); assert.equal(m.g(1000), 1, "el clic en la fogata no abrió el campamento"); m.press("close"); run(90); // que la cámara termine de acomodarse
seek(5); assert(m.named && m.what.includes("Árbol"), "no dice qué es el árbol"); click(5); assert.equal(m.g(1003), 5); run(900, () => m.g(1004) > 0); assert(m.g(1004) > 0, "el clic no llegó al árbol");
const wood = () => Array.from({ length: 24 }, (_, i) => m.g(514 + i * 4)).reduce((a, b) => a + b, 0);
run(400, () => wood() > 0); assert.equal(wood(), 3, "el clic no taló"); run(180); const loaded = load(m);
m.tell(5, 0, 0, 0, "Space"); m.frame(); assert.equal(m.g(9), 3, "la barra no levantó toda la leña"); if (loaded < 3) assert.equal(m.g(28), 11);
m.tell(5, 0, 0, 0, "KeyI"); m.frame(); assert.equal(m.g(1000), 2, "no abrió el inventario"); m.tell(5, 0, 0, 0, "KeyI"); m.frame(); assert.equal(m.g(1000), 0);
// Lo que suelta queda en el piso y se vuelve a levantar
m.tell(5, 0, 0, 0, "KeyI"); m.frame(); const carried = load(m), lying = floor(m).length, slot = (p, i) => [p.g(SLOTS + i * 2) - 1, p.g(SLOTS + 1 + i * 2)], where = (p, k) => Array.from({ length: 16 }, (_, i) => i).find((i) => slot(p, i)[0] === k);
m.press("cell" + where(m, 1)); m.press("drop"); m.frame(); assert.equal(m.g(9), 0); assert.equal(floor(m).length, lying + 1);
m.press("side"); m.press("store"); m.press("mv0-30"); m.press("quick0"); m.frame(); assert.equal(m.g(12) + m.g(13), 0, "guardó sin cofre"); m.press("close"); m.tell(5, 0, 0, 0, "Space"); m.frame(); assert.equal(load(m), carried, "lo soltado no volvió");
// Una tecla de caminar corta lo que iba a hacer, y dejar apretado también: ahí quiere caminar
click(5); m.tell(5, 0, 0, 0, "KeyW"); m.frame(); assert.equal(m.g(1003), 0, "caminar no cortó"); m.tell(6, 0, 0, 0, "KeyW"); m.frame();
click(5, 40); assert.equal(m.g(1003), 0, "dejar apretado no camina");
// En el teléfono, lo mismo con un toque
{ const at = seek(5); assert(at); run(30); const q = seek(5); m.tell(1, ...q, 8 + 16); m.frame(); m.tell(3, ...q, 8 + 16); m.frame(); assert(m.g(1003) === 5 || m.g(1004) > 0, "el toque no mandó a talar"); }
// Un clic en el piso, donde sea, termina: llega o para, pero no queda empujando
for (const at of [[60, 300], [330, 300], [195, 560], [330, 560], [60, 560]]) { m.tell(2, ...at); m.frame(); if (m.g(1001)) continue; m.tell(1, ...at, 0); m.tell(3, ...at, 0); assert.equal(m.s(23), 1); run(1200, () => !m.s(23)); assert.equal(m.s(23), 0, "sigue empujando hacia " + at); }
// Una cosa suelta: se acerca hasta verla y le hace clic
const thing = Array.from({ length: m.g(40) }, (_, i) => THINGS + i * THING).filter((at) => !m.g(at + 4)).sort((a, b) => Math.hypot(m.g(a) - m.s(0), m.g(a + 1) - m.s(2)) - Math.hypot(m.g(b) - m.s(0), m.g(b + 1) - m.s(2)))[0];
if (go(m, m.g(thing), m.g(thing + 1), 5)) { const had = load(m); seek(1); assert(m.named && /Chatarra|Piedra|Bayas/.test(m.what), "no dice qué es la cosa: " + m.what); click(1); run(400, () => load(m) > had); assert(load(m) > had, "el clic no levantó la cosa"); }
// La mochila grande queda en el piso: sigue ahí al recargar, una sola, y recién al hacerle clic es de uno. La mochila llena no la frena, pero lo demás no entra
partida = "";
{ let q = await visit("valle", false, 1); const wait = (n, done = () => false) => { for (let i = 0; i < n && !done(); i++) q.frame(); }, near = (x, z) => { for (let k = 0; k < 12; k++) { const a = x + Math.sin(k / 2) * 1.45, b = z + Math.cos(k / 2) * 1.45; if (q.free(Math.round(a * 2), Math.round(b * 2)) && route(q, a, b)) return go(q, a, b, 0.4); } };
  for (const b of boxes(q).slice(0, 2)) { near(b.x, b.z); wait(20); q.press("use"); wait(130); }
  assert.equal(q.g(1228), 2, "no revisó las dos"); const bag = floor(q).find((o) => o.what === 202); assert(bag, "no cayó la mochila"); assert.equal(q.g(OWNED + 102), 0);
  const lies = () => floor(q).map((o) => [o.what, o.many, Math.round(o.x * 2), Math.round(o.z * 2)].join()).sort().join(" "); let was = lies(); q.press("bag"); q.frame(); q = await visit("valle", false, 1); q.frame(); assert.equal(lies(), was, "al recargar cambió lo del piso"); assert(boxes(q).filter((b) => b.open).length === 2);
  // Una partida de la versión anterior se abre igual, y pierde solo lo que esa versión no sabía guardar
  const now = partida, seven = ["7", ...now.split(",").slice(1, 187)].map((x, i) => [16, 18, 19, 29].includes(i) ? 0 : x).join(); // sin la ropa de todos los días, que no conocía
  partida = seven; { const old = await visit("valle", false, 1); assert.equal(old.g(1228), 2); assert.equal(old.g(40), 13); assert.equal(old.g(WORN + 1), 112, "la partida vieja quedó sin camisa"); old.frame(); } partida = now; q = await visit("valle", false, 1);
  // Mochila llena: el equipo entra igual y lo demás se queda donde estaba
  const full = now.split(","); for (let i = 0; i < 8; i++) full[118 + i] = 215; partida = full.join(); q = await visit("valle", false, 1); q.frame(); assert.equal(load(q), 120); const o = floor(q).find((o) => o.what === 202), others = floor(q).length;
  assert(go(q, o.x, o.z, 1.2)); q.press("use"); q.frame(); assert.equal(q.g(OWNED + 102), 1, "no agarró la mochila"); assert.equal(q.g(WORN + 7), 103); assert(q.g(28) === 21); assert(load(q) > 120, "con la mochila grande no juntó lo demás"); assert(floor(q).length < others); }
// El inventario entero, con una partida que tiene de todo: acomodar, partir, guardar, comer y fabricar lo que se lleva puesto
const zeros = (n) => Array(n).fill(0).join(",");
partida = `4,1,40,30,0,3,7,3,4,1,0,90,60,20,5,1,1,1,${zeros(58)},7,2,0,0,0,0,0,0,103,204,301,505,502,${zeros(11)},190,260,320,405,502,${zeros(11)}`;
const v = await visit("valle", false, 1); v.frame(); assert.equal(v.g(13), 60, "no abrió la partida con lugares"); v.tell(5, 0, 0, 0, "KeyI"); v.frame(); assert.equal(v.g(1000), 2);
const at = (i) => slot(v, i), all = () => [8, 9, 10, 11, 608, 12, 13, 14, 15, 609].map((i) => v.g(i)), sum = () => all().reduce((a, b) => a + b, 0), had = sum();
v.press("mv0-7"); assert.deepEqual([at(0), at(7)], [[-1, 0], [0, 3]], "no movió"); v.press("mv7-1"); assert.deepEqual([at(7), at(1)], [[1, 4], [0, 3]], "no cambió de lugar");
v.press("mv1-9"); assert.deepEqual(at(1), [0, 3], "usó un lugar cerrado"); v.press("cell1"); v.press("split"); assert.deepEqual([at(1), at(0)], [[0, 2], [0, 1]], "no partió"); v.press("mv0-1"); assert.deepEqual(at(1), [0, 3], "no juntó");
v.press("mv1-24"); assert.equal(v.g(12), 90, "tocó el cofre sin tenerlo a la vista"); v.press("side"); v.press("mv1-24"); assert.equal(v.g(12), 93); v.press("quick25"); assert.equal(v.g(13), 0, "no sacó toda la madera, y entraba"); for (let i = 0; i < SACK; i++) assert(at(i)[1] <= 15, "un lugar con más de 15"); assert.equal(sum(), had, "se perdió algo");
v.press("store"); assert.equal(load(v), 0); v.press("quick" + (SACK + Array.from({ length: 40 }, (_, i) => i).find((i) => at(SACK + i)[0] === 4))); assert.equal(v.g(608), 9); v.press("side"); const life = v.g(1); v.press("eat"); assert(Math.abs(v.g(1) - life - 15) < 0.01, "no curó"); v.press("cell0"); v.press("act"); assert(Math.abs(v.g(1) - life - 30) < 0.01, "no curó"); assert.equal(v.g(608), 7);
for (const [k, price] of [[0, 5], [1, 10], [2, 4], [3, 5], [4, 6], [102, 9]]) { const was = sum(); v.press("build" + k); assert.equal(v.g(OWNED + k), 1, "no fabricó " + k); assert.equal(sum(), was - price, "cobró mal " + k); v.press("build" + k); assert.equal(sum(), was - price, "cobró dos veces"); }
v.press("mv0-9"); assert.equal(at(9)[0], 4, "la mochila grande no abrió lugares"); v.press("out9"); assert(v.g(608) < 7, "no soltó"); v.press("close"); v.frame(); assert.equal(v.g(1000), 0);
for (const bad of ["mv", "mv-", "mv1-", "mv999-1", "mv1-99", "mv64-1", "quick99", "out-1", "cell", "act", "split", "drop", "build9", "build307", "build75", "put9", "put999", "off9", "off5", "quick105", "out105", "mv105-3", "mv109-3", "quick109", "use28", "go0", "wear99"]) { const was = all().join(); v.press(bad); v.frame(); assert.equal(all().join(), was, "un botón inventado cambió algo: " + bad); }
const kept = all().join(); const u = await visit("valle"); assert.equal([8, 9, 10, 11, 608, 12, 13, 14, 15, 609].map((i) => u.g(i)).join(), kept, "al recargar cambió el inventario"); assert.equal(u.g(WORN + 7), 103);
// De noche se duerme en la fogata, y de día no se puede
{ const s = partida.split(","); s[185] = 800; partida = s.join(","); const n = await visit("valle"), days = n.g(1230); n.frame(); assert(n.s(22) > 0.9, "no se hizo de noche"); n.press("use"); n.press("sleep"); n.frame(); assert.equal(n.g(1230), days + 1, "no durmió"); assert(n.g(1229) < 0.01 && n.s(22) < 0.2, "no amaneció"); assert.equal(n.g(1000), 0); n.press("sleep"); assert.equal(n.g(1230), days + 1, "durmió de día"); }
}
// La campaña: en cada lugar se puede hacer lo que pide, y de punta a punta en tres, uno por cada pedido
if (!half || half === "campania") {
const PLACES = ["valle", "acropolis", "desierto", "selva", "jardin", "nieve", "volcan", "pantano", "caverna", "puerto", "centro", "castillo", "feria", "oeste", "arrecife", "hongos", "salar", "estacion", "colosos", "fiordo", "andes"];
const RADIO = [1, 5, 11, 17, 18, 20], DOWN = [3, 7, 12, 14, 15], STATE = 2176, TOWERS = 2352, BOSS = 2206;
partida = ""; { const v = await visit("valle", false, 1); v.frame(); } const base = partida.split(",").map(Number); assert.equal(base[0], 12);
// Bien equipado: juego de acero y hoja de plasma, todo a +3, y los lugares que se pidan
const ready = (state = {}) => { const a = [...base]; a[182] = 12; a[192] = 0; for (const [part, id] of [[0, 70], [1, 71], [2, 72], [3, 73], [4, 74], [5, 90]]) { a[15 + part] = id + 1; a[24 + Math.floor(id / 20)] |= 1 << id % 20; a[198 + Math.floor(id / 6)] += 3 * 2 ** (id % 6 * 3); } a[2] = 160; for (const [i, v] of Object.entries(state)) a[189 + Math.floor((i - 1) / 10)] += v * 4 ** ((i - 1) % 10); return a.join(); };
const beside = (p, x, z, r) => { for (let k = 0; k < 13; k++) { const a = x + Math.sin(k / 2) * r, b = z + Math.cos(k / 2) * r; if (p.free(Math.round(a * 2), Math.round(b * 2)) && route(p, a, b)) return [a, b]; } };
const some = (process.argv[3] ?? "").split(",").filter(Boolean).map(Number), all = some.length ? some : PLACES.map((_, i) => i).slice(1);
for (const i of all) {
  partida = ready(); const p = await visit(PLACES[i]); p.frame(); const n = p.g(BOSS); assert(n > 0 && n === p.g(41), PLACES[i] + ": no hay guardián"); assert.equal(p.g(DOGS + (n - 1) * DOG + 5), 6, "el guardián no duerme");
  const den = [p.g(DOGS + (n - 1) * DOG), p.g(DOGS + 1 + (n - 1) * DOG)]; assert(beside(p, ...den, 1.2), PLACES[i] + ": no se llega al guardián"); const far = Math.hypot(den[0] - p.landing[0], den[1] - p.landing[1]); assert(far > 18, PLACES[i] + ": el guardián duerme en la puerta");
  const want = DOWN.includes(i) ? 0 : RADIO.includes(i) ? 1 : 3; assert.equal(p.g(2204), want, PLACES[i] + ": faltan aparatos");
  const at = Array.from({ length: want }, (_, k) => [p.g(TOWERS + k * 6), p.g(TOWERS + 1 + k * 6)]); for (const q of at) assert(beside(p, ...q, 1.3), PLACES[i] + ": no se llega a un aparato en " + q);
  let near = 99; for (const a of at) for (const b of at) if (a !== b) near = Math.min(near, Math.hypot(a[0] - b[0], a[1] - b[1])); assert(near > 8, PLACES[i] + ": aparatos pegados");
  console.log(`${PLACES[i]}: guardián a ${far.toFixed(0)} m${want ? `, ${want === 1 ? "radio" : "repetidoras"} a ${at.map((q) => Math.hypot(q[0] - p.landing[0], q[1] - p.landing[1]).toFixed(0)).join(", ")} m` : ""}`);
}
// Pega y se corre: del pisotón para atrás, de la embestida para el costado
function brawl(p, until, limit = 60 * 200) {
  for (let n = 0; n < limit && !until(); n++) {
    assert(!p.g(5), "lo tumbaron"); const list = dogs(p).filter((q) => q.what !== DEAD && q.what !== 6).sort((a, b) => a.d - b.d), q = list[0]; let to = null;
    if (q) {
      const dx = (q.x - p.s(0)) / (q.d || 1), dz = (q.z - p.s(2)) / (q.d || 1);
      if (q.what === 9 && q.d < 5) steer(p, -dx, -dz, true); else if (q.what === 7 || q.what === 8) steer(p, dz, -dx, true); else if (q.what === 3 && q.d < 2.8) steer(p, -dx, -dz, true);
      else { if (q.d < 3.2 && p.g(3) <= 0) p.press("hit"); if (q.d > 2) { const path = route(p, q.x, q.z); to = path?.[Math.min(2, path.length - 1)]; to ? steer(p, to[0] - p.s(0), to[1] - p.s(2), true) : still(p); } else still(p); }
    } else return still(p);
    p.frame(); tally.segundos += 1 / 60;
  }
  still(p);
}
for (const [i, prize] of some.length ? [] : [[3, 91], [9, 103], [17, 97]]) {
  partida = ready(); const p = await visit(PLACES[i]), from = tally.segundos, mine = () => p.g(STATE + i), boss = p.g(BOSS) - 1;
  // Dormido no le pasa nada
  const life = p.g(DOGS + 6 + boss * DOG); assert(life > 1500);
  if (p.g(2204) === 3) for (let k = 0; k < 3; k++) for (let t = 0; t < 12 && !p.g(TOWERS + 3 + k * 6); t++) { const a = beside(p, p.g(TOWERS + k * 6), p.g(TOWERS + 1 + k * 6), 1.3); if (!go(p, ...a, 0.4, true)) { assert(!p.g(5), "lo tumbaron"); continue; } for (let j = 0; j < 20; j++) p.frame(); if (p.g(26) !== 7) continue; p.press("use"); for (let j = 0; j < 300 && p.g(1225); j++) { p.frame(); if (p.g(3) <= 0 && dogs(p).some((q) => q.what !== DEAD && q.d < 2.6)) { p.press("hit"); } } brawl(p, () => !dogs(p).some((q) => q.what === 2 || q.what === 3), 60 * 40); }
  else if (p.g(2204) === 1) { for (let t = 0; t < 8 && !p.g(2202); t++) { go(p, ...beside(p, p.g(TOWERS), p.g(TOWERS + 1), 1.3), 0.4, true); for (let j = 0; j < 20; j++) p.frame(); p.press("use"); for (let j = 0; j < 120; j++) p.frame(); } assert(p.g(2202), "no prendió la radio"); for (let j = 0; j < 60 * 150 && mine() === 0; j++) { brawl(p, () => mine() !== 0, 60); if (mine() === 0 && Math.hypot(p.g(TOWERS) - p.s(0), p.g(TOWERS + 1) - p.s(2)) > 12) go(p, ...beside(p, p.g(TOWERS), p.g(TOWERS + 1), 1.6), 1, true); p.frame(); } }
  else for (let t = 0; t < 40 && mine() === 0; t++) { const q = dogs(p).filter((q) => q.what !== DEAD && q.i !== boss).sort((a, b) => a.d - b.d)[0]; if (!q) break; go(p, q.x, q.z, 2.5, true); brawl(p, () => mine() !== 0 || !dogs(p).some((q) => q.what === 2 || q.what === 3), 60 * 40); }
  assert.equal(mine(), 1, PLACES[i] + ": hizo lo que pedía y el guardián no despertó"); 
  for (let t = 0; t < 30 && mine() === 1; t++) { const q = dogs(p)[boss]; if (q.what === 6 || q.d > 12) go(p, q.x, q.z, 3, true); brawl(p, () => mine() !== 1); }
  assert.equal(mine(), 2, PLACES[i] + ": no pudo con el guardián"); settle(p); assert(floor(p).some((q) => q.what === 100 + prize), "no dejó lo que cuidaba"); assert(floor(p).some((q) => q.what === 30), "no dejó núcleos");
  const back = await visit(PLACES[i]); assert.equal(back.g(STATE + i), 2, "al recargar se olvidó"); assert.equal(back.g(BOSS), 0); assert(back.g(OWNED + prize) || floor(back).some((q) => q.what === 100 + prize), "se perdió el premio");
  console.log(`${PLACES[i]}: liberado en ${((tally.segundos - from) / 60).toFixed(1)} min`);
}
if (!some.length) {
  // El primer capítulo, contado una sola vez; lo cerrado no se abre, y con tres liberados sí
  cards.length = 0; partida = ready(); let v = await visit("valle"); for (let i = 0; i < 400; i++) v.frame(); assert.deepEqual(cards, [7]); v.press("go6"); assert.equal(v.went(), null, "dejó ir a la fábrica"); assert.equal(v.g(28), 35); v.press("go1"); assert.equal(v.went(), null); v = await visit("valle"); for (let i = 0; i < 400; i++) v.frame(); assert.deepEqual(cards, [7], "contó dos veces lo mismo");
  partida = ready({ 3: 2, 9: 2, 17: 2 }); v = await visit("valle"); for (let i = 0; i < 400; i++) v.frame(); v.press("go6"); assert.equal(v.went(), null); v.press("go1"); assert.equal(v.went(), "?mapa=acropolis&juego=1", "no se abrió el capítulo 2");
  // Con la fábrica apagada, el final; y una vuelta más
  const end = ready({ 6: 2, 18: 2, 3: 2, 9: 2, 17: 2, 1: 2, 4: 2, 10: 2, 11: 2, 2: 2, 5: 2, 7: 2, 8: 2 }).split(","); end[192] = 5; end[196] = 1; partida = end.join(); cards.length = 0; v = await visit("valle"); for (let i = 0; i < 400; i++) v.frame(); assert.deepEqual(cards, [8], "no contó el final"); v.press("alarm"); v.frame(); assert.equal(v.g(2200), 1); assert.equal(v.g(STATE + 6), 0); v.press("go6"); assert.equal(v.went(), null); v.press("roam"); v.press("go6"); assert.equal(v.went(), "?mapa=volcan&juego=1");
}
}
// El sandbox: con todo desde el primer cuadro, sin misiones ni carteles, y cada botón del panel hace lo suyo
if (!half || half === "sandbox") {
  free = "&libre=1"; partida = ""; cards.length = 0;
  let v = await visit("valle"); const alive = () => dogs(v).filter((q) => q.what !== DEAD).length, tap = (id) => { v.press(id); v.frame(); };
  assert.equal(v.g(1000), 0, "arrancó con un cartel abierto"); for (let id = 0; id < 114; id++) assert(v.g(OWNED + id), "falta el equipo " + id); for (let k = 0; k < KINDS; k++) assert(v.g(inChest(k)) > 0 || k === 0 || (k > 22 && k < 29), "falta en el cofre " + k); // las provisiones hechas se piden en el panel
  tap("arena"); assert.equal(v.g(1000), 9, "no abrió el panel"); for (let i = 0; i < 5; i++) tap("atab" + i); tap("arena"); assert.equal(v.g(1000), 0); v.tell(5, 0, 0, 0, "KeyP"); v.frame(); assert.equal(v.g(1000), 9);
  for (let i = 0; i < 15; i++) { tap("set" + i); for (let p = 0; p < 5; p++) assert.equal(v.g(WORN + p), i * 5 + p + 1); } tap("strip"); assert.equal(v.g(WORN), 0);
  // Abajo de la armadura queda la ropa de siempre, que también se saca, y el cuerpo se dibuja igual
  assert.deepEqual([1, 3, 4].map((p) => v.g(WORN + p)), [112, 113, 114], "sin equipo no quedó con su ropa"); for (const p of [1, 3, 4]) { tap("empty"); tap("off" + p); assert.equal(v.g(WORN + p), 0, "no se sacó la ropa"); assert.equal(v.g(SLOTS) - 1, 100 + { 1: 111, 3: 112, 4: 113 }[p], "la ropa no quedó en la mochila"); } for (let i = 0; i < 30; i++) v.frame(); tap("strip"); assert.equal(v.g(WORN + 1), 112); tap("set6");
  for (let id = 75; id < 111; id++) { tap("put" + id); assert([5, 6, 7, 8].some((p) => v.g(WORN + p) === id + 1), "no se puso " + id); }
  tap("lvl5"); assert.equal(v.g(2240), 5); tap("lvl0"); assert.equal(v.g(2240), 0);
  for (let k = 0; k < KINDS; k++) { tap("empty"); tap("give" + k); assert(v.g(inBag(k)) >= 5, "no dio " + k); }
  tap("safe1"); const foes = [0, 1, 2, 103, 104, 109, 110, 111, 113, 114, 117, 121, 122, 123, ...Array.from({ length: 20 }, (_, i) => 201 + i)];
  for (const f of foes) { tap("clear"); assert.equal(alive(), 0); v.press("call" + f); assert.equal(alive(), 1, "no apareció " + f); tap("close"); for (let i = 0; i < 90; i++) v.frame(); assert.equal(v.g(5), 0); tap("arena"); }
  tap("clear"); tap("crowd"); assert.equal(alive(), 2); tap("calm1"); tap("time3"); assert(v.s(22) > 0.7, "no se hizo de noche");
  assert.deepEqual(cards.filter((k) => k !== 9), [], "contó algo de la campaña");
  // De cualquier mapa a cualquier otro, sin pasar por la base, y con lo elegido
  let at = "valle"; for (const [i, to] of [[3, "selva"], [9, "puerto"], [0, "valle"]]) { v.press("go" + i); assert.equal(v.went(), `?mapa=${to}&juego=1`, "no salió de " + at); v = await visit(to); at = to; v.frame(); assert.equal(v.g(41), 0, "había enemigos"); assert.equal(v.g(2205), 5); }
  // El mapa de la esquina: vos en el centro, el campamento cerca, y los dos dibujos del tamaño del lugar. El grande dice las veinte salidas
  { v = await visit("valle"); v.frame(); v.frame(); for (const k of [0, 1]) assert.deepEqual(v.layers[k], [384, 392, 384 * 392 * 4]);
    let m = v.maps.map, me = m.marks.at(-1); assert.equal(me[5], 1); assert(Math.hypot(me[0], me[1]) < 0.001 && Math.abs(m.x - (v.s(0) + 64) * 2) < 0.01 && Math.abs(m.y - (v.s(2) + 68) * 2) < 0.01, "el mapa no está centrado en vos"); assert.equal(m.marks.filter((q) => q[5] === 2).length, 1);
    for (const q of m.marks) assert(Math.abs(q[0]) <= 0.901 && Math.abs(q[1]) <= 0.901, "una marca se sale del mapa");
    v.tell(5, 0, 0, 0, "KeyM"); for (let i = 0; i < 4; i++) v.frame(); assert.equal(v.g(1000), 10, "la M no abre el mapa"); assert.equal(v.names.split("<b").length - 1, 20); assert.equal(v.maps.plan.marks.filter((q) => q[5] === 2).length, 20);
    v.tell(5, 0, 0, 0, "KeyM"); v.frame(); assert.equal(v.g(1000), 0, "la M no cierra el mapa"); v.press("mini"); v.frame(); assert.equal(v.g(1000), 10); v.press("close"); v.frame(); assert.equal(v.g(1000), 0); }
  // Los arcos: a cada lugar se sale caminando desde el valle, y se vuelve por uno que está cerca de donde se llega
  const IDS = ["valle", "acropolis", "desierto", "selva", "jardin", "nieve", "volcan", "pantano", "caverna", "puerto", "centro", "castillo", "feria", "oeste", "arrecife", "hongos", "salar", "estacion", "colosos", "fiordo", "andes"], gone = new Set();
  const arches = () => Array.from({ length: v.s(100) }, (_, i) => [0, 1, 2, 3].map((k) => v.s(101 + i * 4 + k))), home = arches(); assert.equal(home.length, 20); assert.equal(new Set(home.map((a) => a[3])).size, 20, "hay dos arcos al mismo lugar");
  for (const [x, z, , to] of home) { v = await visit("valle"); v.go(x, z); assert.deepEqual([v.g(26), v.g(27)], [10, to], "en el arco no ofrece salir a " + IDS[to]); v.press("use"); assert.equal(v.went(), `?mapa=${IDS[to]}&juego=1&desde=0`); gone.add(to); }
  for (const [, , , to] of home) { v = await visit(IDS[to], false, 0, "&desde=0"); v.frame(); for (const k of [0, 1]) assert.deepEqual(v.layers[k], [256, 264, 256 * 264 * 4], IDS[to] + ": el mapa no se dibujó"); const [a, ...rest] = arches(); assert(a && !rest.length && a[3] === 0, IDS[to] + ": no tiene por dónde volver"); assert(Math.hypot(v.s(0) - a[0], v.s(2) - a[1]) < 4.5, IDS[to] + ": no aparece al lado del arco"); if (to % 4) continue;
    // Lo que haya tirado al lado se junta antes
    v.go(a[0], a[1]); for (let i = 0; i < 6 && v.g(26) !== 10; i++) { v.press("use"); for (let k = 0; k < 130; k++) v.frame(); } assert.equal(v.g(26), 10, IDS[to] + ": no ofrece volver " + v.g(26)); v.press("use"); assert.equal(v.went(), `?mapa=valle&juego=1&desde=${to}`); v = await visit("valle", false, 0, "&desde=" + to); v.frame(); const b = home.find((q) => q[3] === to); assert(Math.hypot(v.s(0) - b[0], v.s(2) - b[1]) < 4.5, "no volvió al arco de " + IDS[to]); }
  // Con el mouse: dice a dónde va, y un clic desde lejos lleva hasta ahí
  { v = await visit("valle", false, 1); const [x, z] = home.find((q) => q[3] === 10); v.go(x - Math.sin(YAW) * 6, z - Math.cos(YAW) * 6); let hit = null; for (let y = 100; y < 700 && !hit; y += 10) for (let i = 10; i < 385 && !hit; i += 10) { v.tell(2, i, y, 0); v.frame(); if (v.named && /ciudad/.test(v.what)) hit = [i, y]; } assert(hit, "no se puede señalar el arco"); v.tell(1, hit[0], hit[1], 0); v.tell(3, hit[0], hit[1], 0); for (let i = 0; i < 300 && !v.went(); i++) v.frame(); assert.equal(v.went(), "?mapa=centro&juego=1&desde=0", "el clic no lo llevó"); }
  v = await visit("selva"); tap("calm0"); v = await visit("selva"); v.frame(); assert(v.g(41) > 4, "no volvieron los enemigos"); assert.equal(v.g(2206), 0, "hay guardián sin pedirlo");
  // Si lo tumban, se levanta ahí mismo
  tap("safe0"); tap("arena"); tap("strip"); tap("clear"); for (let i = 0; i < 6; i++) tap("call0"); tap("close"); for (let i = 0; i < 6000 && !v.g(5); i++) v.frame(); assert(v.g(5), "no lo tumbaron"); for (let i = 0; i < 120; i++) v.frame(); assert.equal(v.g(1000), 4); tap("rise"); assert.equal(v.g(5), 0); assert.equal(v.went(), null); assert.equal(v.g(1000), 0);
  free = "";
}
// El refugio: elegir una pieza, apuntar, poner, abrir la puerta, sacar, y que siga ahí al volver
if (!half || half === "refugio") {
  free = "&libre=1"; partida = ""; refugio = "";
  let v = await visit("valle", false, 1); const tap = (id) => { v.press(id); v.frame(); }, key = (k) => { v.tell(5, 0, 0, 0, k); v.tell(6, 0, 0, 0, k); v.frame(); }, many = () => v.fort(0);
  const part = (p) => ({ kind: p & 15, x: (p >> 4) & 63, z: (p >> 10) & 127, turn: (p >> 17) & 3, open: (p >> 19) & 1 }), all = () => Array.from({ length: many() }, (_, i) => part(v.fort(i + 1)));
  // Mueve el mouse por la pantalla hasta que la pieza marcada cumpla
  let at; const aim = (ok) => { for (let y = 60; y < 760; y += 14) for (let x = 10; x < 385; x += 14) { at = [x, y]; v.tell(2, x, y, 0); v.frame(); if (v.fort(1001) && ok(part(v.fort(1001)), v.fort(1002))) return [x, y]; } return null; };
  const click = (q) => { assert(q, "no encontró dónde apuntar"); v.tell(2, q[0], q[1], 0); v.frame(); v.tell(1, q[0], q[1], 0); v.tell(3, q[0], q[1], 0); v.frame(); v.frame(); };
  tap("arena"); tap("safe1"); tap("calm1"); tap("clear"); tap("close");
  const X = 28, Z = 41, cx = (X + 64) / 2 - 2, cz = (Z + 70 - 1) / 2 - 3; v.go(X, Z);
  key("KeyC"); assert.equal(v.fort(1000), 1, "la C no abre construir");
  // Un techo en el aire no entra; un cuadro con todo, sí
  key("Digit5"); assert(aim((p, why) => p.kind === 5 && why === 6), "dejó poner un techo sin paredes");
  for (const x of [0, 1]) for (const z of [0, 1]) { tap("mk1"); click(aim((p, why) => why === 0 && p.x === cx + x && p.z === cz + z)); } assert.equal(many(), 4);
  for (const x of [0, 1]) { tap(x ? "mk2" : "mk4"); click(aim((p, why) => why === 0 && p.x === cx + x && p.z === cz + 2 && !(p.turn & 1))); tap("mk2"); click(aim((p, why) => why === 0 && p.x === cx + x && p.z === cz && !(p.turn & 1))); }
  for (const z of [0, 1]) { tap("mk2"); click(aim((p, why) => why === 0 && p.x === cx && p.z === cz + z && p.turn & 1)); tap("mk3"); click(aim((p, why) => why === 0 && p.x === cx + 2 && p.z === cz + z && p.turn & 1)); }
  // El lado de afuera queda siempre para afuera
  assert.deepEqual(all().filter((p) => p.kind > 1).map((p) => p.turn).sort(), [0, 0, 1, 1, 2, 2, 3, 3], "alguna pared quedó al revés");
  tap("mk5"); for (const x of [0, 1]) for (const z of [0, 1]) click(aim((p, why) => why === 0 && p.x === cx + x && p.z === cz + z)); assert.equal(many(), 16);
  key("Digit2"); const wall = aim((p) => p.x === cx + 1 && p.z === cz + 2 && !(p.turn & 1)); key("KeyR"); assert.notEqual(v.fort(1002), 2); key("KeyR"); click(wall); assert.equal(many(), 16, "puso dos veces lo mismo");
  key("Escape"); assert.equal(v.fort(1000), 0); assert(v.fort(1004) > 1000 && v.fort(1007) > 100, "no se armó el dibujo");
  // Quieto al lado, la puerta sigue cerrada y se ofrece; caminando hacia ella se abre sola, deja pasar y se cierra atrás. Por la pared no se pasa
  const dx = (cx - 32) * 2 + 1, dz = (cz + 2) * 2 - 70, wait = (n) => { for (let i = 0; i < n; i++) v.frame(); }, open = () => !!all().find((p) => p.kind === 4).open;
  const push = (way, n = 110) => { let seen = false; const b = Math.cos(YAW) * way, a = Math.sin(YAW) * way; v.tell(1, HOME[0], HOME[1], 24); v.tell(2, HOME[0] + a * 50, HOME[1] - b * 50, 24); for (let i = 0; i < n; i++) { v.frame(); seen ||= open(); } v.tell(3, HOME[0], HOME[1], 24); v.frame(); return seen; };
  v.go(dx, dz + 1.3); wait(60); assert(!open(), "se abrió sin que nadie fuera"); assert.equal(v.g(26), 8, "no ofrece abrir la puerta");
  assert(push(1), "no se abrió sola"); assert(v.s(2) < dz - 0.5 && v.s(2) > dz - 4, "no entró por la puerta: " + v.s(2)); assert.equal(v.fort(1003), 1, "adentro no se ve por dentro"); wait(60); assert(!open(), "no se cerró atrás");
  assert(push(-1), "no se abrió para salir"); assert(v.s(2) > dz + 0.5, "no salió: " + v.s(2)); wait(60); assert(!open(), "no se cerró al salir");
  v.go(dx + 2, dz + 1.3); assert(!push(1, 60) && v.s(2) > dz + 0.2, "atravesó la pared");
  for (const off of [-1.3, 1.3]) { v.go(dx + off, dz + 1); assert(push(1), "no lo acomodó hacia la puerta"); assert(v.s(2) < dz - 0.5, "quedó contra la pared de al lado: " + v.s(2)); }
  // A mano también, y al rato se cierra igual
  v.go(dx, dz + 1.3); tap("use"); assert(open(), "no abrió a mano"); assert.equal(v.g(27), 1); wait(400); assert(!open(), "quedó abierta");
  // Un clic adentro desde el otro lado de la pared: da la vuelta y entra por la puerta. Y lo mismo para salir
  const cell = (x, z) => { key("KeyC"); key("Digit1"); const all = []; aim((p) => { if (p.kind === 1 && p.x === x && p.z === z) all.push([...at]); return false; }); key("Escape"); assert(all.length, "no encontró el cuadro"); return [0, 1].map((k) => all.reduce((n, q) => n + q[k], 0) / all.length); }, inside = () => v.fort(1003) === 1 && v.s(0) > dx - 1 && v.s(0) < dx + 3 && v.s(2) < dz && v.s(2) > dz - 4;
  v.go(dx - 2.6, dz - 3); assert(!inside()); click(cell(cx + 1, cz)); wait(500); assert(inside(), "el clic no lo llevó adentro: " + [v.s(0) - dx, v.s(2) - dz]); assert(!open());
  click(cell(cx - 2, cz)); wait(500); assert(v.s(0) < dx - 1.5, "el clic no lo sacó: " + [v.s(0) - dx, v.s(2) - dz]); assert(!open());
  // Se guarda, sobrevive a otro mapa y no se mezcla con la partida
  const was = all(); tap("arena"); v.press("go3"); v = await visit("selva", false, 1); v.frame(); tap("make"); assert.equal(v.fort(1000), 0, "se puede construir en la selva"); v = await visit("valle", false, 1); v.frame(); assert.deepEqual(all(), was, "el refugio cambió");
  // Sacar todo, de a una
  v.go(X, Z); key("KeyC"); key("KeyX"); for (let i = 0; i < 16 && many(); i++) { const n = many(); click(aim(() => true)); assert(many() < n, "no sacó nada"); } assert.equal(many(), 0); key("Escape");
  // La huerta: poner dos canteros, plantar lo elegido, regar los dos juntos, cosechar al piso, comer, y que siga igual al volver
  { const bed = (i, q) => v.g(232 + i * 4 + q), flat = (what) => floor(v).filter((o) => o.what === what).reduce((n, o) => n + o.many, 0), use = () => { tap("use"); v.frame(); }, bx = (cx - 32) * 2 + 1, bz = (cz - 35) * 2 + 1;
    tap("arena"); tap("empty"); for (const k of [31, 34]) tap("give" + k); tap("close"); v.go(bx + 1, bz + 2.6); key("KeyC"); key("Digit6"); for (const x of [0, 1]) click(aim((p, why) => why === 0 && p.kind === 6 && p.x === cx + x && p.z === cz)); assert.equal(many(), 2); assert(bed(0, 0) > 0 && bed(1, 0) > 0, "las reglas no se enteraron del cantero");
    key("Digit1"); assert(!aim((p, why) => why === 0 && p.x === cx && p.z === cz), "dejó poner piso arriba del cantero"); key("Escape");
    v.go(bx, bz); assert.deepEqual([v.g(26), v.g(27)], [9, 100], "no ofrece plantar"); key("Digit4"); use(); assert.equal(bed(0, 1), 0, "plantó sin preguntar"); assert(/Papa/.test(v.seeds) && v.picking, "no abrió el selector"); key("Escape"); assert(!v.picking, "no se cerró"); use(); v.go(bx, bz + 5); assert(!v.picking, "no se cerró al irse"); v.go(bx, bz); use(); key("Digit4"); assert(!v.picking); assert.deepEqual([bed(0, 1), v.g(inBag(34)), bed(1, 1)], [4, 4, 0], "no plantó maíz"); assert.equal(v.g(27), 234, "no ofrece regar"); use(); assert(bed(0, 3) > 195 && bed(1, 3) > 195, "no regó los dos"); assert.notEqual(v.g(26), 9, "ofrece algo cuando no hay nada que hacer");
    v.go(bx + 2, bz); use(); tap("seed31"); assert.deepEqual([bed(1, 1), v.g(inBag(31))], [1, 4]); for (let i = 0; i < 600; i++) v.frame(); assert(bed(1, 2) > 0.05 && bed(1, 2) < 0.08 && bed(0, 2) > 0.02, "creció raro: " + [bed(0, 2), bed(1, 2)]);
    const plot = [0, 1, 2, 4, 5, 6].map((q) => v.g(232 + q)); v.press("bag"); v.press("close"); tap("arena"); tap("heal"); tap("close"); v = await visit("valle", false, 1); v.frame(); [0, 1, 2, 4, 5, 6].forEach((q, i) => assert(Math.abs(v.g(232 + q) - plot[i]) < 0.02, "al volver cambió la huerta")); assert.equal(many(), 2);
    tap("arena"); tap("ripen"); tap("safe1"); tap("calm1"); tap("clear"); tap("close"); v.go(bx + 2, bz); for (let i = 0; i < 20; i++) v.frame(); assert.equal(v.g(27), 331, "no ofrece cosechar"); use(); assert(flat(31) >= 3, "la cosecha no cayó al piso"); assert.equal(v.g(inBag(31)), 4); assert.equal(bed(1, 1), 0); for (let i = 0; i < 90; i++) v.frame(); use(); assert(v.g(inBag(31)) >= 7, "no levantó las zanahorias"); assert.equal(flat(31), 0);
    // Con un clic desde lejos: va y cosecha. Al sacar el cantero, lo plantado no se pierde
    v.go(bx, bz + 5); { let hit = null; for (let y = 60; y < 700 && !hit; y += 10) for (let x = 10; x < 385 && !hit; x += 10) { v.tell(2, x, y, 0); v.frame(); if (v.named && /Maíz/.test(v.what)) hit = [x, y]; } assert(hit, "no se puede señalar el cantero"); click(hit); } for (let i = 0; i < 240; i++) v.frame(); assert(flat(34) >= 3, "el clic no cosechó");
    v.go(bx + 2, bz); if (v.g(26) !== 9) { use(); for (let i = 0; i < 30; i++) v.frame(); }
    // Lo que no tiene, en el sandbox aparece; y de una se llenan los dos. La última queda marcada: Espacio la repite
    use(); tap("seedall"); tap("seed35"); assert.deepEqual([bed(0, 1), bed(1, 1), v.g(inBag(35))], [5, 5, 3], "no llenó los dos con calabaza"); tap("arena"); tap("ripen"); tap("close"); use(); for (let i = 0; i < 90; i++) v.frame(); use(); for (let i = 0; i < 30; i++) v.frame(); assert.equal(bed(1, 1), 0); use(); assert(v.picking); key("Space"); assert.equal(bed(1, 1), 5, "Espacio no repitió la última"); assert.equal(bed(0, 1), 5);
    tap("arena"); tap("ripen"); tap("close"); use(); for (let i = 0; i < 90; i++) v.frame(); use(); for (let i = 0; i < 30; i++) v.frame(); use(); tap("seed31"); assert.equal(bed(1, 1), 1, "no volvió a plantar"); const left = v.g(inBag(31)); v.go(bx + 1, bz + 2.6); key("KeyC"); key("KeyX"); for (const x of [1, 0]) click(aim((p) => p.kind === 6 && p.x === cx + x)); key("Escape"); assert.equal(many(), 0); assert.equal(bed(0, 0) + bed(1, 0), 0); assert.equal(flat(31), 1, "se perdió lo plantado"); assert.equal(v.g(inBag(31)), left); v.go(X, Z);
  }
  // Una pared suelta cerca del barranco, con la cámara de lejos y de cerca: se señala entera y se saca
  for (const far of [9, 12, 17, 22, 30]) {
    v.go(31, 45.6); key("KeyC"); key("Digit2"); click(aim((p, why) => why === 0 && p.x === 46 && p.z === 58 && !(p.turn & 1))); assert.equal(many(), 1);
    key("KeyX"); v.tell(4, 0, -5000, 0); v.tell(4, 0, Math.log(far / 9) * 1000, 0); for (let i = 0; i < 90; i++) v.frame();
    let n = 0; aim(() => { n++; return false; }); assert(n > (far > 20 ? 4 : 10), `a ${far} m casi no se puede señalar la pared: ${n}`); click(aim(() => true)); assert.equal(many(), 0, `a ${far} m no la sacó`); key("Escape");
  }
  v.tell(4, 0, -5000, 0); v.tell(4, 0, Math.log(19 / 9) * 1000, 0); for (let i = 0; i < 90; i++) v.frame();
  // En la parte nueva del mapa también se construye y se planta, y sigue ahí al volver
  { const wide = (p) => (p >> 4 & 63) | (p >> 24) << 6, cols = () => Array.from({ length: many() }, (_, i) => wide(v.fort(i + 1))), px = 86, pz = 62; v.go(px, pz); const bc = Math.floor((px + 64) / 2);
    key("KeyC"); key("Digit6"); click(aim((p, why) => why === 0 && wide(v.fort(1001)) === bc)); key("Digit1"); click(aim((p, why) => why === 0 && wide(v.fort(1001)) === bc + 1)); key("Escape"); assert.deepEqual(cols(), [bc, bc + 1]); assert.equal(refugio[0], "2");
    const at = v.g(232); assert(at > 6400, "el cantero no quedó en su cuadro"); const cz2 = ((at - 1) % 6400) / 64 | 0; v.go(bc * 2 - 63, cz2 * 2 - 69); assert.equal(v.g(26), 9, "no ofrece plantar ahí"); tap("use"); tap("seed31"); assert.equal(v.g(233), 1);
    const kept = [cols(), v.g(232)]; tap("arena"); v.press("go3"); v = await visit("selva", false, 1); v.frame(); v = await visit("valle", false, 1); v.frame(); assert.deepEqual([cols(), v.g(232)], kept, "lo construido al este no volvió"); assert.equal(v.g(233), 1, "lo plantado al este no volvió");
    v.go(px, pz); key("KeyC"); key("KeyX"); for (let i = 0; i < 6 && many(); i++) click(aim(() => true)); assert.equal(many(), 0); key("Escape"); assert.equal(v.g(232), 0); }
  // Donde había un árbol: parado no deja; talado, sí, y vuelve cuando se saca el piso
  const tree = v.trees.find((q) => Math.hypot(q[0] - 34, q[1] - 43) < 3), on = (p) => p.x === Math.floor((tree[0] + 64) / 2) && p.z === Math.floor((tree[1] + 70) / 2); assert(tree, "no hay árbol cerca de donde se prueba");
  v.go(tree[0], tree[1] + tree[2] + 0.75); key("KeyC"); const there = aim((p, why) => on(p) && why === 2); assert(there, "dejó construir sobre un árbol en pie"); key("Escape");
  const cut = () => Array.from({ length: 20 }, (_, i) => v.g(432 + i * 4) > 0 && v.g(433 + i * 4) === -1).includes(true); assert.equal(v.g(26), 5, "no hay árbol a mano"); tap("use"); for (let i = 0; i < 1500 && !cut(); i++) v.frame(); assert(cut(), "no lo taló"); for (let i = 0; i < 400; i++) v.frame();
  key("KeyC"); click(aim((p, why) => on(p) && why === 0)); assert.equal(many(), 1, "no dejó construir donde taló"); v.go(tree[0], tree[1]); assert(Math.hypot(v.s(0) - tree[0], v.s(2) - tree[1]) < 0.3, "el tronco sigue frenando"); assert(!cut(), "el árbol sigue anotado"); v.go(tree[0], tree[1] + 3); key("KeyX"); click(aim((p) => on(p))); assert.equal(many(), 0); key("Escape"); v.go(tree[0], tree[1] + tree[2] + 0.75); assert.equal(v.g(26), 5, "el árbol no volvió");
  free = ""; refugio = "";
}
// El taller: juntar del mapa, armar en la mesada, poner muebles, usarlos, moverlos con todo adentro, mejorar una pared, y que siga igual al volver
if (!half || half === "taller") {
  free = "&libre=1"; partida = ""; refugio = "";
  let v = await visit("valle", false, 1); const tap = (id) => { v.press(id); v.frame(); }, key = (k) => { v.tell(5, 0, 0, 0, k); v.tell(6, 0, 0, 0, k); v.frame(); }, many = () => v.fort(0), wait = (n) => { for (let i = 0; i < n; i++) v.frame(); };
  const part = (p) => ({ kind: p & 15, x: (p >> 4) & 63, z: (p >> 10) & 127, turn: (p >> 17) & 3, grade: p >>> 26 }), all = () => Array.from({ length: many() }, (_, i) => part(v.fort(i + 1))), one = (kind) => all().find((p) => p.kind === kind);
  const aim = (ok) => { for (let y = 60; y < 760; y += 12) for (let x = 10; x < 385; x += 12) { v.tell(2, x, y, 0); v.frame(); if (v.fort(1001) && ok(part(v.fort(1001)), v.fort(1002))) return [x, y]; } return null; };
  const click = (q, why = "no encontró dónde apuntar") => { assert(q, why); v.tell(2, q[0], q[1], 0); v.frame(); v.tell(1, q[0], q[1], 0); v.tell(3, q[0], q[1], 0); v.frame(); v.frame(); };
  const bag = (k) => k > 35 ? v.g(2912 + k - 36) : v.g(inBag(k)), stock = (k) => k > 35 ? bag(k) + v.g(2936 + k - 36) : have(v, k), flat = (what) => floor(v).filter((o) => o.what === what).reduce((n, o) => n + o.many, 0);
  const put = (kind, x, z, turn = 0) => { tap("mk" + kind); for (let i = 0; i < 4; i++) { const q = aim((p, why) => why === 0 && p.kind === kind && p.x === x && p.z === z); assert(q, `no deja poner el mueble ${kind} en ${x} ${z}: ` + v.said); if (part(v.fort(1001)).turn === turn) return click(q); key("KeyR"); } assert.fail("no gira"); };
  const tidy = () => { for (let i = 0; i < 6 && v.g(26) !== 11; i++) { tap("use"); wait(20); if (v.g(1000)) tap("close"); } };
  tap("arena"); tap("safe1"); tap("calm1"); tap("clear"); tap("empty"); tap("close");
  // Rocas, pasto, barro y un mueble viejo: con un toque sigue hasta que se rompe, y lo que sale cae al piso
  const kinds = {}; for (let i = 0; i < v.g(3744); i++) kinds[v.g(3426 + i * 8)] ??= i; assert.deepEqual(Object.keys(kinds), ["1", "2", "3", "4"], "falta algo para juntar");
  for (const [kind, what] of [[1, 5], [2, 38], [3, 40], [4, 36]]) {
    const at = 3424 + kinds[kind] * 8, spot = [v.g(at), v.g(at + 1)]; let near = false;
    for (let a = 0; a < 12 && !near; a++) { v.go(spot[0] + Math.sin(a) * 1.15, spot[1] + Math.cos(a) * 1.15); near = v.g(26) === 12 && v.g(27) === kinds[kind]; } assert(near, "no se ofrece trabajar " + kind);
    for (let i = 0; i < 600 && v.g(at + 3) !== -1; i++) { if (i % 150 === 0 && !(v.g(at + 3) > 0)) tap("use"); v.frame(); } assert.equal(v.g(at + 3), -1, "no se rompió " + kind); assert(flat(what) > 0, "no cayó nada al piso: " + kind); assert.equal(bag(what), 0, "fue directo a la mochila"); wait(60); tap("use"); wait(10); assert(bag(what) > 0, "no lo levantó: " + kind); assert(v.g(26) !== 12 || v.g(27) !== kinds[kind], "sigue ofreciendo lo roto");
  }
  // Armar a mano: una receta, arrastrando, y con dos toques. Lo grande, solo en un banco
  tap("arena"); tap("empty"); for (const k of [1, 38, 38]) tap("give" + k); tap("close"); v.go(60, 60); const left = [bag(1), bag(38)];
  key("KeyG"); assert.equal(v.g(1000), 11, "la G no abre fabricar"); tap("fit1"); tap("arm1"); assert.deepEqual([bag(39), stock(38)], [1, left[1] - 2 + v.g(2938)], "no salió la soga"); tap("wipe"); tap("mv201-300"); tap("arm1"); assert.equal(bag(36), 1, "arrastrando la madera no salió la tabla"); tap("wipe"); tap("quick201"); const logged = stock(1), sawn = stock(36); tap("armall"); assert.equal(stock(36) + flat(36), sawn + logged, "no armó todo"); assert.equal(stock(1), 0);
  const wide = bag(36); tap("wipe"); tap("fit6"); tap("arm1"); assert.equal(bag(42), 0, "armó la sierra sin banco"); key("KeyG"); assert.equal(v.g(1000), 0); assert.equal(bag(36), wide);
  // Un piso de tres por tres cobra; el banco se arma a mano, se pone, y con él la sierra
  const X = 28, Z = 41, cx = (X + 64) / 2 - 2, cz = (Z + 70 - 1) / 2 - 3, mid = (c, r) => [(c - 32) * 2 + 1, (r - 35) * 2 + 1], [mx, mz] = mid(cx + 1, cz + 1), beside = (c, r, dz = 0.75) => { const q = mid(c, r); v.go(q[0], q[1] + dz); };
  tap("arena"); tap("empty"); for (const k of [36, 36, 36, 36, 36, 36]) tap("give" + k); tap("close"); v.go(mx, mz + 4); key("KeyC"); const boards = stock(36);
  for (const x of [0, 1, 2]) for (const z of [0, 1, 2]) { tap("mk1"); click(aim((p, why) => why === 0 && p.x === cx + x && p.z === cz + z)); } assert.equal(many(), 9); assert.equal(stock(36), boards - 18, "el piso no cobró lo suyo");
  tap("mk9"); assert(aim((p, why) => why === 13), "deja poner un banco que no tiene"); key("Escape"); v.go(mx, mz); tap("craft"); tap("fit2"); tap("arm1"); assert.equal(bag(44), 1, "no armó el banco"); tap("close"); key("KeyC"); put(9, cx, cz); assert.equal(bag(44), 0, "no gastó el banco"); assert(one(9)); key("Escape");
  beside(cx, cz); assert.deepEqual([v.g(26), v.g(27)], [11, 9], "no ofrece usar el banco"); tap("arena"); for (const k of [1, 1, 6, 6, 5, 40, 37, 36]) tap("give" + k); tap("close"); tap("use"); assert.equal(v.g(1000), 11); for (const [r, k] of [[6, 42], [7, 43], [8, 45], [3, 37]]) { const had = stock(k); tap("fit" + r); tap("arm1"); assert(stock(k) > had, "en el banco no salió la receta " + r); tap("wipe"); } tap("close");
  // Las máquinas: se cargan, trabajan solas, y lo hecho se agarra
  v.go(mx, mz + 0.3); key("KeyC"); put(7, cx + 1, cz); put(8, cx + 2, cz); put(10, cx, cz + 2, 1); assert.deepEqual([v.g(3280) > 0, v.g(3281), v.g(3288) > 0, v.g(3289)], [true, 7, true, 8]); key("Escape");
  beside(cx + 1, cz); assert.equal(v.g(27), 7); tap("arena"); tap("give1"); tap("give40"); tap("close"); tap("use"); assert.equal(v.g(1000), 12, "no abre la sierra"); tap("all1"); const logs = v.g(3283); assert(logs >= 5, "no cargó la madera"); wait(700); assert.equal(v.g(3286), 2, "con el panel abierto no trabaja"); tap("close"); tap("arena"); tap("hurry"); tap("close"); assert.equal(v.g(3286), logs * 2); tap("use"); const had = stock(36); tap("collect"); assert.equal(stock(36) + flat(36), had + logs * 2, "se perdieron tablas"); tap("close");
  beside(cx + 2, cz); assert.equal(v.g(27), 8); tap("arena"); tap("empty"); tap("give1"); tap("give40"); tap("close"); tap("use"); tap("one40"); assert.equal(v.g(3291), 2); wait(60); assert.equal(v.g(3295), 0, "cocinó sin fuego"); tap("log1"); assert(v.g(3292) > 39); wait(1260); assert.equal(v.g(3294), 1, "no salió el ladrillo"); tap("collect"); assert.equal(bag(41), 1); tap("close");
  // El baúl guarda, no se saca lleno, y al moverlo va con todo
  const q = mid(cx, cz + 2); v.go(q[0] + 0.7, q[1]); tidy(); assert.equal(v.g(27), 10, "no ofrece el baúl"); tap("use"); assert.equal(v.g(1000), 2); const mine = bag(40) + bag(41) + bag(1); assert(mine > 0); tap("store"); assert.equal(bag(40) + bag(41) + bag(1), 0, "no guardó"); const inside = [0, 1, 2].map((i) => [v.g(3072 + i * 2), v.g(3073 + i * 2)]); assert(inside[1][0] > 0); tap("quick80"); assert.equal(v.g(3073), 0, "no sacó del baúl"); tap("store"); tap("close");
  key("KeyC"); key("KeyX"); assert(aim((p, why) => p.kind === 10 && why === 14), "deja sacar un baúl lleno"); assert(aim((p, why) => p.kind === 1 && p.x === cx && why === 11), "deja sacar el piso de abajo de un mueble"); const full = [...Array(24)].map((_, i) => v.g(3072 + i)).join();
  key("KeyG"); click(aim((p) => p.kind === 10)); click(aim((p, why) => why === 0 && p.kind === 10 && p.x === cx + 1 && p.z === cz + 2)); assert.deepEqual([one(10).x, one(10).z], [cx + 1, cz + 2], "no se movió"); assert.equal([...Array(24)].map((_, i) => v.g(3072 + i)).join(), full, "al moverlo cambió lo guardado"); assert(v.g(3264) > 0); key("Escape");
  // Con Escape, lo que estaba moviendo queda donde estaba
  key("KeyC"); key("KeyG"); click(aim((p) => p.kind === 7)); key("Escape"); assert.equal(v.fort(1000), 21); key("Escape"); assert.equal(v.fort(1000), 0); assert.deepEqual([one(7).x, one(7).z], [cx + 1, cz]);
  // Una pared de madera pasa a ladrillo pagando la diferencia, y al sacarla vuelve todo
  tap("arena"); tap("empty"); for (const k of [36, 36, 37, 41, 41]) tap("give" + k); for (const k of [46, 48, 49, 50]) tap("give" + k); tap("set1"); tap("close"); v.go(mx, mz + 0.4); key("KeyC"); const start = [36, 37, 41].map(stock); key("Digit2"); click(aim((p, why) => why === 0 && p.x === cx + 1 && p.z === cz && !(p.turn & 1))); assert.deepEqual([36, 37, 41].map(stock), [start[0] - 3, start[1] - 3, start[2]]);
  key("KeyT"); click(aim((p, why) => why === 0 && p.grade === 1 && p.x === cx + 1 && p.z === cz && !(p.turn & 1)), "no deja mejorar la pared"); assert.equal(one(2).grade, 1); assert.deepEqual([36, 37, 41].map(stock), [start[0] - 5, start[1] - 3, start[2] - 6], "no cobró la diferencia"); assert.equal(refugio[0], "2");
  put(13, cx + 1, cz); assert(one(13), "no colgó el farol"); put(11, cx + 2, cz + 1, 3); put(14, cx, cz + 1, 1); put(15, cx + 2, cz + 2, 2);
  key("KeyX"); click(aim((p, why) => why === 0 && p.kind === 2)); assert(!one(2) && !one(13), "el farol quedó en el aire"); assert.deepEqual([36, 37, 41].map(stock), start, "no devolvió lo que costó"); assert(stock(48) > 0); key("Escape");
  // El perchero cambia todo de un toque, ida y vuelta; la cama, solo de noche; la mesa de desarme devuelve materiales
  const wear = () => [0, 1, 2, 3, 4].map((i) => v.g(WORN + i)), set = wear(), rack = mid(cx, cz + 1); assert(set.every((x) => x > 0)); v.go(rack[0] + 0.8, rack[1]); assert.equal(v.g(27), 14, "no ofrece el perchero"); tap("use"); assert.deepEqual([3377, 3378, 3379, 3380, 3381].map(v.g), set, "no colgó el equipo"); assert.notDeepEqual(wear(), set); tap("use"); assert.deepEqual(wear(), set, "no se lo volvió a poner");
  const cot = mid(cx + 2, cz + 1); tap("arena"); tap("time1"); tap("close"); v.go(cot[0] - 1.45, cot[1]); wait(5); assert.equal(v.g(27) % 100, 11, "no ofrece la cama"); const day = v.g(865); tap("use"); assert.equal(v.g(28), 58); tap("arena"); tap("time3"); tap("close"); wait(5); assert.equal(v.g(27), 411); tap("use"); assert(v.g(28) !== 58, "de noche no deja dormir");
  const strip = mid(cx + 2, cz + 2); v.go(strip[0] - 0.9, strip[1] + 0.4); assert.equal(v.g(27), 15, "no ofrece la mesa de desarme"); tap("use"); assert.equal(v.g(1000), 13); const spare = [...Array(75).keys()].find((i) => i > 0 && v.g(OWNED + i) > 0 && ![...Array(12)].some((_, k) => v.g(WORN + k) === i + 1)); assert(spare !== undefined, "no hay nada para desarmar"); const sum = () => every.reduce((n, k) => n + stock(k) + flat(k), 0), before = sum(); tap("see" + spare); tap("strip1"); assert.equal(v.g(28), 56, "no lo desarmó"); assert.equal(v.g(OWNED + spare), 1, "en el sandbox el equipo no se gasta"); assert(sum() > before, "no devolvió nada"); tap("close");
  // Todo sigue en su lugar al volver de otro mapa, y los costos se apagan con un botón
  const kept = [all(), full, v.g(3280), v.g(3288)]; tap("arena"); v.press("go3"); v = await visit("selva", false, 1); v.frame(); tap("craft"); assert.equal(v.g(1000), 11, "afuera no se puede armar a mano"); tap("close"); v = await visit("valle", false, 1); v.frame(); assert.deepEqual([all(), [...Array(24)].map((_, i) => v.g(3072 + i)).join(), v.g(3280), v.g(3288)], kept, "al volver cambió el taller");
  tap("arena"); tap("empty"); tap("close"); v.go(mx, mz + 4); key("KeyC"); tap("mkfree"); const none = stock(36); key("Digit1"); click(aim((p, why) => why === 0 && p.kind === 1)); assert.equal(many(), kept[0].length + 1); assert.equal(stock(36), none, "gastó con los costos apagados"); key("Escape");
  free = ""; refugio = ""; partida = "";
}
console.log("la aventura: bien", half || "entera");
