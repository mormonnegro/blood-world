// Puente entre Blood y el navegador. No sabe nada del juego: traduce llamadas
// a WebGL y a la página, y le avisa a Blood de cada cuadro y de cada evento.
const canvas = document.querySelector("canvas");
// La pantalla de carga: solo la tiene el juego, no la portada
const cover = document.querySelector("#carga"), bar = document.querySelector("#avance"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let shown = 0, breath = 0;
const advance = (x, what) => {
  if (!cover) return;
  shown = Math.max(shown, Math.min(x, 1)); const n = Math.round(shown * 100);
  bar.firstElementChild.style.transform = `scaleX(${shown})`; bar.setAttribute("aria-valuenow", n);
  document.querySelector("#cuanto").textContent = n + " %"; document.querySelector("#paso").textContent = what;
};
// Deja que la página se dibuje, pero solo si hace rato que no puede: respirar en cada paso alargaría la carga
const breathe = async () => { if (performance.now() - breath < 30) return; await Promise.race([new Promise((r) => requestAnimationFrame(() => setTimeout(r))), sleep(60)]); breath = performance.now(); };
const fail = (m) => { cover?.classList.add("fallo"); const p = document.querySelector("#load") ?? document.body; p.textContent = "No se pudo abrir el juego: " + m; throw new Error(m); };
advance(0.04, "Buscando un lugar"); await breathe();
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
if (!gl) fail("este navegador no tiene WebGL2.");
for (const n of ["EXT_color_buffer_float", "EXT_color_buffer_half_float", "EXT_texture_filter_anisotropic"]) gl.getExtension(n);

// Un dibujo que falta se cambia por sus iniciales, y no se vuelve a pedir
const missing = new Set(), stand = (i) => {
  const src = i.getAttribute("src"), name = /iconos\/([a-z-]+)/.exec(src)?.[1] ?? "", short = name.split("-").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  i.classList.add("falta"); i.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='${name ? 160 : 90}'>${name ? `<rect x='14' y='14' width='132' height='132' rx='18' fill='none' stroke='#c9c9c0' stroke-width='5'/><text x='80' y='102' font-family='sans-serif' font-size='62' font-weight='600' fill='#c9c9c0' text-anchor='middle'>${short}</text>` : "<rect width='160' height='90' fill='#2b3027'/>"}</svg>`);
};
addEventListener("error", (v) => { const i = v.target; if (i.tagName !== "IMG" || i.src.startsWith("data:")) return; missing.add(i.getAttribute("src")); stand(i); }, true);
// Rearma un pedazo de página sin perder dónde estaba el foco ni cuánto se había corrido cada lista (data-queda)
let aim = "";
const refill = (box, html) => {
  const was = aim || (box.contains(document.activeElement) ? document.activeElement.id : ""), rolls = [...box.querySelectorAll("[data-queda]")].map((x) => [x.id, x.scrollTop, x.scrollLeft]);
  box.innerHTML = html; aim = "";
  for (const [id, y, x] of rolls) { const b = document.getElementById(id); if (b) { b.scrollTop = y; b.scrollLeft = x; } }
  for (const b of box.querySelectorAll("[data-queda] [aria-pressed=true]")) b.scrollIntoView({ block: "nearest", inline: "nearest" });
  for (const i of box.querySelectorAll("img")) if (missing.has(i.getAttribute("src"))) stand(i);
  // Si el botón ya no está o quedó apagado, sigue en lo elegido
  if (was) for (const b of [document.getElementById(was), box.querySelector("[data-queda] [aria-pressed=true]"), box.querySelector("[aria-pressed=true]")]) { b?.focus({ preventScroll: true }); if (box.contains(document.activeElement)) break; }
  if (box.id === "panel" && !box.contains(document.activeElement)) box.querySelector("[role$=dialog]")?.focus({ preventScroll: true });
};

let e, world;
const programs = [], things = [null], keep = (x) => things.push(x) - 1, at = (i) => things[i >>> 0];
const drop = (i) => { const x = things[i]; things[i] = null; delete bytes[i]; return x; };
// Cuánto ocupa en la placa cada textura, malla y destino que pide el juego
const pictures = []; // las capas del mapa
const bytes = {}, texel = (f) => ({ [gl.RGBA32F]: 16, [gl.RGBA16F]: 8, [gl.R8]: 1, [gl.RG8]: 2, [gl.R16F]: 2 })[f] ?? 4;
const f32 = (p, n) => new Float32Array(e.memory.buffer, p >>> 0, n), u32 = (p, n) => new Uint32Array(e.memory.buffer, p >>> 0, n), u8 = (p, n) => new Uint8Array(e.memory.buffer, p >>> 0, n);
const text = (p, n) => new TextDecoder().decode(u8(p, n));
const where = (p, name, n) => { const o = at(p), k = text(name, n); return o.at[k] ??= gl.getUniformLocation(o.p, k); };
const shader = (kind, src) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); return s; };

// Cursores del juego: cada dibujo va dos veces, abajo gordo y oscuro para que se vea sobre cualquier piso
const drawn = (x, y, body, other) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36' stroke-linecap='round' stroke-linejoin='round'><g fill='none' stroke='#14160f' stroke-width='4.5'>${body}</g>${body}</svg>`)}") ${x} ${y}, ${other}`;
const cursors = ["",
  drawn(17, 16, "<g fill='#f6eddc'><rect x='9.5' y='8' width='4' height='14' rx='2'/><rect x='14' y='5' width='4' height='16' rx='2'/><rect x='18.5' y='6' width='4' height='15' rx='2'/><rect x='23' y='9' width='4' height='13' rx='2'/><path d='M9.5 18h17.5v5a8 8 0 0 1-8 8h-2c-3 0-5-1.200-6.500-3.200L4.300 20.600a2.100 2.100 0 0 1 3.200-2.700L9.500 20z'/></g>", "grab"),
  drawn(8, 10, "<path fill='#c98b4a' d='M13.500 11.500l2.600-2.600L31 27.600a2.100 2.100 0 0 1-3 3z'/><path fill='#eef1ee' d='M17.800 5.200l2.400 5.200-6.600 6.800-5.400-2.200C7 18.500 5.500 20 3.500 21 2 13.500 8.500 5 17.800 5.200z'/>", "pointer"),
  drawn(18, 18, "<path fill='none' stroke='#ff6a4a' stroke-width='2.4' d='M18 4v7M18 25v7M4 18h7M25 18h7M18 9.500a8.500 8.500 0 1 0 .01 0'/><circle cx='18' cy='18' r='1.600' fill='#ff6a4a'/>", "crosshair"),
  "pointer"];
const env = {
  gl_program(a, an, b, bn) {
    const p = gl.createProgram(), parts = [shader(gl.VERTEX_SHADER, text(a, an)), shader(gl.FRAGMENT_SHADER, text(b, bn))];
    for (const s of parts) gl.attachShader(p, s);
    gl.linkProgram(p);
    programs.push(p); return keep({ p, parts, at: {} });
  },
  gl_check(i) {
    const { p, parts } = at(i);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail(parts.map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
  },
  gl_slot(p, name, n, slot) { const o = at(p).p, k = gl.getUniformBlockIndex(o, text(name, n)); if (k !== gl.INVALID_INDEX) gl.uniformBlockBinding(o, k, slot); },
  gl_use: (p) => gl.useProgram(at(p).p),
  gl_set_int: (p, name, n, x) => gl.uniform1i(where(p, name, n), x),
  gl_set: (p, name, n, x, y, z, w) => gl.uniform4f(where(p, name, n), x, y, z, w),
  gl_buffer: () => keep(gl.createBuffer()),
  gl_upload(target, b, p, n, usage) { gl.bindBuffer(target, at(b)); gl.bufferData(target, f32(p, n), usage); bytes[b] = n * 4; },
  gl_fetch(b, p, n) { gl.bindBuffer(gl.ARRAY_BUFFER, at(b)); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, f32(p, n)); },
  gl_patch(b, from, p, n) { gl.bindBuffer(gl.ARRAY_BUFFER, at(b)); gl.bufferSubData(gl.ARRAY_BUFFER, from, f32(p, n)); },
  gl_upload_index(target, b, p, n, usage) { gl.bindBuffer(target, at(b)); gl.bufferData(target, u32(p, n), usage); bytes[b] = n * 4; },
  gl_block: (slot, b) => gl.bindBufferBase(gl.UNIFORM_BUFFER, slot, at(b)),
  gl_layout: () => keep(gl.createVertexArray()),
  gl_bind_layout: (v) => gl.bindVertexArray(at(v)),
  gl_attr(loc, size, b, stride, offset, divisor) { gl.bindBuffer(gl.ARRAY_BUFFER, at(b)); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(loc, divisor); },
  // layers = 0: textura común; si no, una pila de imágenes
  gl_texture(w, h, layers, inside, format, type, p, n) {
    const t = gl.createTexture(), target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, d = n ? (type === gl.FLOAT ? f32(p, n / 4) : u8(p, n)) : null;
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t);
    layers ? gl.texImage3D(target, 0, inside, w, h, layers, 0, format, type, d) : gl.texImage2D(target, 0, inside, w, h, 0, format, type, d);
    const i = keep({ t, target }); bytes[i] = w * h * (layers || 1) * texel(inside); return i;
  },
  gl_tune(i, name, x) { const { t, target } = at(i); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t); gl.texParameteri(target, name, x); },
  gl_mips(i) { const { t, target } = at(i); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t); gl.generateMipmap(target); bytes[i] *= 4 / 3; },
  gl_bind_texture(unit, i) { const { t, target } = at(i); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); },
  gl_drop_texture: (i) => gl.deleteTexture(drop(i).t),
  gl_canvas_memory(w, h, inside, samples) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, inside, w, h); const i = keep(r); bytes[i] = w * h * samples * texel(inside); return i; },
  gl_drop_memory: (i) => gl.deleteRenderbuffer(drop(i)),
  gl_target: () => keep(gl.createFramebuffer()),
  gl_drop_target: (i) => gl.deleteFramebuffer(drop(i)),
  gl_bind_target: (i) => gl.bindFramebuffer(gl.FRAMEBUFFER, at(i)),
  gl_attach_texture: (point, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, at(i).t, 0),
  gl_attach_memory: (point, i) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, at(i)),
  gl_resolve(from, to, w, h, bits) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, at(from)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, at(to)); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, bits, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); },
  gl_viewport: (w, h) => gl.viewport(0, 0, w, h),
  gl_clear(r, g, b, bits) { gl.clearColor(r, g, b, 1); gl.clear(bits); },
  gl_enable: (c, on) => (on ? gl.enable(c) : gl.disable(c)),
  gl_blend: (a, b) => gl.blendFunc(a, b),
  gl_write: (color, depth) => { const c = !!color; gl.colorMask(c, c, c, c); gl.depthMask(!!depth); },
  gl_offset: (a, b) => gl.polygonOffset(a, b),
  gl_draw: (mode, first, count, times) => gl.drawArraysInstanced(mode, first, count, times),
  gl_draw_index: (mode, count) => gl.drawElements(mode, count, gl.UNSIGNED_INT, 0),
  gl_draw_piece: (mode, first, count) => gl.drawElements(mode, count, gl.UNSIGNED_INT, first * 4),
  page_canvas(w, h) { canvas.width = w; canvas.height = h; },
  page_html: (id, n, p, m) => refill(document.getElementById(text(id, n)), text(p, m)),
  page_text: (id, n, p, m) => (document.getElementById(text(id, n)).textContent = text(p, m)),
  page_class: (id, n, p, m) => (document.getElementById(text(id, n)).className = text(p, m)),
  page_value: (id, n, x) => (document.getElementById(text(id, n)).value = x),
  page_picture(k, w, h, p, n) {
    const c = (pictures[k] ??= document.createElement("canvas")); c.width = w; c.height = h;
    c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(u8(p, n)), w, h), 0, 0);
  },
  page_chart(id, n, x, y, turn, across, p, m) {
    const c = document.getElementById(text(id, n)), wide = c?.clientWidth; if (!wide) return;
    const r = Math.min(devicePixelRatio || 1, 2), s = Math.round(wide * r), k = s / across, d = c.getContext("2d"), q = f32(p, m);
    if (c.width !== s) c.width = c.height = s;
    d.setTransform(1, 0, 0, 1, 0, 0); d.fillStyle = "#171a15"; d.fillRect(0, 0, s, s);
    d.translate(s / 2, s / 2); d.rotate(turn); d.scale(k, k); d.translate(-x, -y);
    for (const one of pictures) if (one) d.drawImage(one, 0, 0);
    d.lineJoin = "round"; d.lineWidth = 2; d.strokeStyle = "#12140f";
    for (let i = 0; i < m; i += 6) {
      const h = q[i + 3] / 2;
      d.setTransform(r, 0, 0, r, (s / 2) * (1 + q[i]), (s / 2) * (1 + q[i + 1])); d.rotate(q[i + 2]); d.beginPath();
      if (q[i + 5] === 0) d.arc(0, 0, h, 0, 7); else if (q[i + 5] === 2) d.rect(-h, -h, h * 2, h * 2); else { d.moveTo(0, -h); d.lineTo(h * 0.75, h * 0.8); d.lineTo(0, h * 0.4); d.lineTo(-h * 0.75, h * 0.8); d.closePath(); }
      d.fillStyle = "#" + q[i + 4].toString(16).padStart(6, "0"); d.stroke(); d.fill();
    }
  },
  // En un panel el foco se queda: se sigue con el teclado
  page_blur: () => { const b = document.activeElement; if (!b?.closest("#panel")) b?.blur(); },
  page_lock(on) { if (!on) return document.exitPointerLock?.(); if (!document.pointerLockElement) { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} } },
  page_fine_pointer: () => +matchMedia("(pointer: fine)").matches,
  page_stick(x, y, dx, dy, state) {
    const p = document.getElementById("stick"); if (!p) return;
    p.style.left = state ? x + "px" : ""; p.style.top = state ? y + "px" : "";
    p.className = ["rest", "", "run"][state];
    const k = 36 / Math.max(Math.hypot(dx, dy), 1); p.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  },
  page_sound: (on) => sound(on),
  page_volume: (x) => tracks[1]?.gain.setTargetAtTime(x, audio.currentTime, 0.15),
  page_hit: () => play(2, false),
  page_noise: (k, loud, side, rate) => noise(k, loud, side, rate),
  page_bed: (k, loud, side) => bed(k, loud, side),
  page_mute(on) { hushed = !!on; save("sonido", on ? "no" : "si"); if (master) master.gain.setTargetAtTime(on ? 0 : 0.9, ears.currentTime, 0.05); if (!on) wake(); },
  page_muted: () => +hushed,
  page_now: () => performance.now(),
  page_weight: () => weight / 1024,
  page_ask: (p, n) => fetch(text(p, n)).then((r) => (r.ok ? r.text() : Promise.reject())).then((s) => tell(13, 1, 0, 0, s), () => tell(13)),
  page_enabled: (id, n, on) => (document.getElementById(text(id, n)).disabled = !on),
  page_cursor: (k) => (canvas.style.cursor = cursors[k] ?? ""),
  // Con el inventario abierto, el juego queda atrás como una foto oscurecida
  page_still: (on) => {
    let box = document.getElementById("still");
    if (!on) return void box?.remove();
    if (!box) { box = Object.assign(document.createElement("div"), { id: "still" }); box.append(document.createElement("canvas")); canvas.after(box); }
    const c = box.firstChild, d = (c.width = canvas.width, c.height = canvas.height, c.getContext("2d"));
    d.drawImage(canvas, 0, 0); d.fillStyle = "#0c0e0a80"; d.fillRect(0, 0, c.width, c.height);
  },
  page_calm: () => +matchMedia("(prefers-reduced-motion: reduce)").matches,
  page_memory: () => e.memory.buffer.byteLength / 1048576,
  page_shelter: (p, n) => { if (!gone) save(KEY + "Refugio", text(p, n)); },
  page_save: (p, n) => { if (!gone) { save(KEY, text(p, n)); save(KEY + "Mapa", place); } },
  // Solo a otro mapa de este mismo juego. Deja de dibujar: la página ya se está yendo
  page_go: (p, n) => { const u = text(p, n); if (!gone && /^\?mapa=[a-z]+(&juego=1(&desde=\d+)?)?$/.test(u)) { gone = rest = true; location.assign(u + extra); } },
  page_video_memory: () => (Object.values(bytes).reduce((a, b) => a + b, 0) + canvas.width * canvas.height * 4) / 1048576,
};

// Sonido: tres pistas (ambiente, perro, golpe) que compone sonido.wasm en segundo plano la primera vez que se prende
let audio, weight = 0; const tracks = [], clips = [];
function play(i, loop) {
  if (!clips[i] || audio.state !== "running") return;
  const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = clips[i]; s.loop = loop; g.gain.value = i === 1 ? 0 : 0.9; s.connect(g).connect(audio.destination); s.start(); if (loop) tracks[i] = g;
}
function sound(on) {
  if (audio) return void (on ? audio.resume() : audio.suspend());
  audio = new AudioContext();
  for (const i of [0, 1, 2]) {
    const w = new Worker("./sonido.js", { type: "module" });
    w.onmessage = ({ data }) => { const b = audio.createBuffer(2, data.length / 2, 48000); for (const c of [0, 1]) { const d = b.getChannelData(c); for (let k = 0; k < d.length; k++) d[k] = data[k * 2 + c]; } clips[i] = b; w.terminate(); if (i < 2) audio.resume().then(() => play(i, true)); };
    w.postMessage(i);
  }
}
// El sonido de la aventura. El navegador no deja sonar nada hasta el primer toque: recién ahí se componen los sonidos, uno tras otro
let ears, master, wanted = false, hushed = (() => { try { return localStorage.sonido === "no"; } catch { return false; } })(); const heard = [], beds = {};
// Las voces de los zombies están grabadas (web/voces): los números de motor/src/oido.blood y cuántas tomas hay de cada una
const TAKES = { 24: ["quejido-1", "quejido-2"], 25: ["golpe-1"], 26: ["quejido-3", "quejido-4"], 27: ["grunido-1", "grunido-2"], 28: ["muerte-1", "muerte-2"], 29: ["mordida-1", "mordida-2"], 30: ["chillido-1"], 31: ["dolor-1"] }, takes = {};
const record = async (k, i) => { try { const r = await fetch(`./voces/zombie-${TAKES[k][i]}.mp3`); if (r.ok) (takes[k] ??= []).push(await ears.decodeAudioData(await r.arrayBuffer())); } catch {} };
function wake() {
  if (!wanted || hushed) return;
  if (ears) return void (document.hidden || ears.state === "running" || ears.resume());
  if (!navigator.userActivation?.hasBeenActive && navigator.userActivation) return;
  ears = new AudioContext(); master = ears.createGain(); master.gain.value = 0.9; const cap = ears.createDynamicsCompressor(); cap.threshold.value = -10; cap.ratio.value = 6; master.connect(cap).connect(ears.destination);
  const w = new Worker("./sonido.js", { type: "module" }), queue = [21, 22, 14, 15, 3, 4, 13, 16, 1, 5, 6, 7, 8, 9, 10, 11, 12, 17, 18, 19, 20, 23];
  const next = () => (queue.length ? w.postMessage(queue[0]) : w.terminate());
  w.onmessage = ({ data }) => {
    const k = queue.shift(), sides = k < 3 ? 2 : 1, b = ears.createBuffer(sides, data.length / sides, 48000);
    for (let c = 0; c < sides; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = data[i * sides + c]; }
    heard[k] = b; next();
  };
  next(); ears.resume(); for (const k in TAKES) TAKES[k].forEach((_, i) => record(k, i));
}
const voice = (k, side) => { const s = ears.createBufferSource(), g = ears.createGain(), p = ears.createStereoPanner(); s.buffer = heard[k]; p.pan.value = side; s.connect(g).connect(p).connect(master); return { s, g, p }; };
function noise(k, loud, side, rate) {
  if (takes[k]) heard[k] = takes[k][Math.floor(Math.random() * takes[k].length)];
  if (hushed || !heard[k] || ears.state !== "running") return;
  const { s, g } = voice(k, side); g.gain.value = loud; s.playbackRate.value = rate; s.start();
}
// Los fondos no se cortan: cambian de volumen de a poco, y si quedan mudos se sacan
function bed(k, loud, side) {
  wanted = true; if (hushed || !heard[k] || ears.state !== "running") return;
  let b = beds[k]; if (!b) { if (loud < 0.004) return; b = beds[k] = voice(k, side); b.s.loop = true; b.g.gain.value = 0; b.s.start(0, k === 14 ? 0 : Math.random() * b.s.buffer.duration); }
  const t = ears.currentTime; if (loud < 0.004) { b.g.gain.setTargetAtTime(0, t, 0.05); b.s.stop(t + 0.4); delete beds[k]; return; }
  b.g.gain.setTargetAtTime(loud, t, 0.08); b.p.pan.setTargetAtTime(side, t, 0.08);
}
for (const k of ["pointerup", "touchend", "keydown"]) addEventListener(k, wake);
document.addEventListener("visibilitychange", () => { if (ears) document.hidden ? ears.suspend() : hushed || ears.resume(); });
// Los mismos lugares y títulos que motor/src/lugares.blood (probar-pagina.mjs lo revisa): hacen falta antes de bajar el mapa
const names = {
  valle: "El valle de los templos", acropolis: "La acrópolis sobre el mar", desierto: "Las tumbas de arena", selva: "La ciudad bajo la selva",
  jardin: "Los jardines del emperador", nieve: "El monasterio helado", volcan: "La forja del volcán", pantano: "La necrópolis hundida",
  caverna: "El templo bajo tierra", puerto: "El puerto inundado", centro: "El centro de la ciudad",
  castillo: "El castillo sitiado", feria: "La feria abandonada", oeste: "El pueblo del cañón", arrecife: "El mar que se secó",
  hongos: "El bosque de los hongos gigantes", salar: "El salar de las antenas", estacion: "La estación terminal",
  colosos: "El campo de los gigantes caídos", fiordo: "La aldea del fiordo", andes: "Las terrazas del cóndor",
};
const saved = (k) => { try { return localStorage[k]; } catch {} }, save = (k, v) => { try { localStorage[k] = v; } catch {} };
// Al entrar al juego sin elegir lugar toca uno al azar, distinto del último. La portada (con data-inicio) usa siempre la ciudad
const lucky = () => {
  if (document.body.dataset.inicio) return "centro";
  const last = saved("lugar");
  const all = Object.keys(names).filter((x) => x !== last);
  return all[Math.floor(Math.random() * all.length)];
};
// Cada escenario es su propio programa: juego.html?mapa=valle abre mapas/valle.wasm
const asked = new URLSearchParams(location.search), game = asked.get("juego") === "1" && !document.body.dataset.inicio,
  // La aventura se abre como sandbox. La campaña está guardada: se entra agregando &campania=1, y cada una tiene su partida
  war = game && asked.get("campania") === "1", extra = war ? "&campania=1" : "", KEY = war ? "partida" : "libre", mode = !game ? "" : war ? "juego=1&" : "juego=1&libre=1&";
let gone = false; // ya se va a otra página: no se guarda más
const place = asked.get("mapa") || (game ? "valle" : lucky()), self = "?mapa=" + place + (game ? "&juego=1" + extra : ""), file = /^[a-z]+$/.test(place) && place !== "centro" ? `./mapas/${place}.wasm` : "./robots.wasm";
if (cover && names[place]) {
  document.querySelector("#titulo").textContent = names[place];
  const photo = document.querySelector("#foto"); photo.onload = () => photo.classList.add("lista"); photo.src = `./mapas/${place}.jpg`;
}
// Baja de a pedazos para saber cuánto va. El tamaño que anuncia el servidor es el comprimido, así que se compara con lo que pesa un mapa
const pull = async (r) => {
  if (!r.body) return r.arrayBuffer();
  const parts = []; let got = 0;
  for (const reader = r.body.getReader(); ; ) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; advance(0.12 + 0.38 * Math.min(got / 8e5, 1), "Bajando el lugar"); }
  return new Blob(parts).arrayBuffer();
};
advance(0.08, "Bajando el lugar"); await breathe();
const { instance } = await fetch(file, { cache: "no-cache" }).then((r) => (r.ok ? pull(r) : Promise.reject(new Error("no existe el lugar " + place + ".")))).then((b) => ((weight = b.byteLength), WebAssembly.instantiate(b, { env }))).catch((x) => fail(x.message));
save("lugar", place);
e = instance.exports; e.__wasm_call_ctors?.();
world = e.blood_alloc(e.world_size(), 16) >>> 0; if (!world) fail("no alcanza la memoria.");
u8(world, e.world_size()).fill(0);
const ROOM = 8192, words = e.blood_alloc(ROOM, 16) >>> 0;
const put = (s) => { const b = new TextEncoder().encode(s).subarray(0, ROOM); u8(words, ROOM).set(b); return b.length; };
// 1 apretar, 2 mover, 3 soltar, 4 rueda, 5 tecla, 6 soltar tecla, 7 perder el foco, 8 botón de la página, 9 barra,
// 12 a qué sección llegó el scroll, 13 respuesta del servidor (x = 1 si llegó),
// 14 dónde descansa la palanca, 10 mover el mouse escondido, 11 el mouse se escondió o se soltó. En 1-3, n es el botón, más 8 y 16 por dedo si es táctil
const tell = (kind, x = 0, y = 0, n = 0, s = "") => e.world_event(world, 1, kind, x, y, n, words, put(s));

// Dos copias dibujando a la vez pueden colgar la placa de video: la última que se abre o se toca frena a las otras
let rest = false, lost = false;
const note = document.createElement("button"), others = new BroadcastChannel("robots");
note.style.cssText = "position:fixed;inset:0;z-index:99;width:100%;border:0;border-radius:0;padding:24px;background:#14161ae6;color:#f3ead9;font:600 18px/1.5 system-ui;cursor:pointer";
const pause = (m) => { rest = true; document.exitPointerLock?.(); note.textContent = m; document.body.append(note); };
others.onmessage = () => { if (!lost) pause("El juego está abierto en otra ventana. Tocá para seguir acá."); };
note.onclick = (v) => { v.stopPropagation(); if (lost) return location.replace(self); if (game) return location.reload(); others.postMessage(1); rest = false; note.remove(); };
canvas.addEventListener("webglcontextlost", () => { lost = true; pause("La placa de video se reinició. Tocá para volver a cargar el juego."); });
others.postMessage(1);

{
  // La partida va antes del primer paso: el lugar se arma según lo que ya juntaste
  if (game && e.world_load && saved(KEY)) e.world_load(world, 1, words, put(saved(KEY)));
  if (game && e.world_shelter && saved(KEY + "Refugio")) e.world_shelter(world, 1, words, put(saved(KEY + "Refugio")));
  const length = put(mode + (document.body.dataset.inicio ?? "") + (saved("graficos") ? `liviano=${saved("graficos")}&` : "") + (game && /^\d+$/.test(asked.get("desde") ?? "") ? `desde=${asked.get("desde")}&` : "") + location.hash.slice(1)), steps = e.world_steps(), later = gl.getExtension("KHR_parallel_shader_compile");
  const linked = (p) => !later || gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR);
  for (let k = 0; k < steps; k++) {
    // Al final van la conexión de cada programa y la apertura; antes, los pedidos a la placa y el armado del lugar
    const before = steps - 1 - programs.length, wiring = k - before;
    while (programs[wiring] && !linked(programs[wiring])) { advance(0.65 + 0.3 * (programs.filter(linked).length / programs.length), "Preparando la luz"); await sleep(16); breath = performance.now(); }
    e.world_step(world, 1, k, words, length);
    if (wiring < 0) advance(0.5 + 0.15 * ((k + 1) / before), "Armando el lugar"); else advance(0.65 + 0.3 * ((wiring + 1) / programs.length), "Preparando la luz");
    await breathe();
  }
  advance(0.97, "Abriendo la puerta"); breath = 0; await breathe();
  // Si recarga la página, empieza en el campamento
  if (asked.get("desde")) history.replaceState(null, "", self + location.hash);
}
{ const p = document.querySelector("#play"); if (p && saved("libre")) { p.textContent = "Seguir en el sandbox"; const m = saved("libreMapa"); if (names[m]) p.search = `?mapa=${m}&juego=1`; } }
canvas.oncontextmenu = (v) => v.preventDefault();
const locked = () => document.pointerLockElement === canvas;
// El cartel que dice qué hay bajo el mouse lo sigue, sin salirse de la pantalla. Sobre un botón no se muestra
addEventListener("pointermove", (v) => {
  const el = document.getElementById("what"); if (!el || v.pointerType === "touch") return;
  const x = locked() ? innerWidth / 2 : v.clientX, y = locked() ? innerHeight / 2 : v.clientY;
  el.style.visibility = locked() || v.target === canvas ? "visible" : "hidden";
  el.style.transform = `translate(${x}px, ${y}px) translate(${x > innerWidth - 320 ? "calc(-100% - 14px)" : "18px"}, ${y > innerHeight - 130 ? "calc(-100% - 10px)" : "18px"})`;
});
// La hoja de estilos decide dónde descansa la palanca (bordes curvos, cámara del teléfono); se lo cuenta a Blood
const home = () => { const p = document.querySelector("#stick.rest"); if (p) { const r = p.getBoundingClientRect(); if (r.width) tell(14, r.x + r.width / 2, r.y + r.height / 2); } };
// Los dedos van por los eventos táctiles: frenarlos desde el principio evita que el teléfono arrastre la página, vuelva atrás
// desde el borde o abra la lupa. Cada dedo recibe un número chico que no cambia hasta que se levanta
const fingers = [];
const touch = (v) => {
  if (v.cancelable) v.preventDefault();
  if (v.type === "touchstart") home();
  const finger = (kind, i, x, y) => tell(kind, x, y, 8 + (i + 1) * 16);
  for (const t of v.changedTouches) {
    let i = fingers.indexOf(t.identifier);
    if (v.type === "touchstart") { if (i < 0) { i = fingers.findIndex((f) => f === undefined); if (i < 0) i = fingers.length; fingers[i] = t.identifier; } finger(1, i, t.clientX, t.clientY); }
    else if (i >= 0 && v.type === "touchmove") finger(2, i, t.clientX, t.clientY);
    else if (i >= 0) { fingers[i] = undefined; finger(3, i, v.type === "touchend" ? t.clientX : -1e4, v.type === "touchend" ? t.clientY : -1e4); }
  }
  // Si el teléfono se olvidó de avisar que un dedo se levantó
  const here = [...v.touches].map((t) => t.identifier);
  fingers.forEach((f, i) => { if (f !== undefined && !here.includes(f)) { fingers[i] = undefined; finger(3, i, -1e4, -1e4); } });
};
// La portada se recorre con el dedo: ahí los toques son de la página
const paged = !!document.querySelector("[data-toma]");
if (!paged) for (const k of ["touchstart", "touchmove", "touchend", "touchcancel"]) canvas.addEventListener(k, touch, { passive: false });
const mouse = (f) => (v) => { if (paged || v.pointerType !== "touch") f(v); };
canvas.onpointerdown = mouse((v) => { if (!v.button && !locked()) canvas.setPointerCapture(v.pointerId); tell(1, v.clientX, v.clientY, Math.max(v.button, 0)); });
canvas.onpointermove = mouse((v) => (locked() ? tell(10, v.movementX, v.movementY) : tell(2, v.clientX, v.clientY)));
canvas.onpointerup = mouse((v) => tell(3, v.clientX, v.clientY, Math.max(v.button, 0)));
canvas.onpointercancel = mouse(() => tell(3, -1e4, -1e4));
document.addEventListener("pointerlockchange", () => tell(11, +locked()));
// Si la página tiene scroll, la rueda es de la página
const stops = [...document.querySelectorAll("[data-toma]")];
if (!stops.length) canvas.addEventListener("wheel", (v) => { v.preventDefault(); tell(4, v.deltaX, v.deltaY); }, { passive: false });
// Con un panel abierto, las flechas pasan al botón más cercano de ese lado; con Shift, llevan lo de un lugar de la mochila al de al lado
const steer = (v) => {
  const box = document.getElementById("panel"), way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[v.code];
  if (!way || !box || box.classList.contains("off")) return false;
  v.preventDefault();
  const from = document.activeElement, inside = from !== box.querySelector("[role$=dialog]") && box.contains(from), load = v.shiftKey && from.dataset?.lleva;
  if (!inside) { box.querySelector("[aria-pressed=true], button:enabled")?.focus(); return true; }
  const a = from.getBoundingClientRect(); let best, least = 1e9;
  for (const b of box.querySelectorAll(load ? "[data-celda]" : "button:enabled")) {
    const r = b.getBoundingClientRect(); if (b === from || !r.width) continue;
    // Cuánto hay hasta el borde de ese lado, y cuánto se corre para el costado: primero, los de la misma fila o columna
    const far = way[0] ? (way[0] > 0 ? r.left - a.right : a.left - r.right) : way[1] > 0 ? r.top - a.bottom : a.top - r.bottom;
    const side = way[0] ? (r.top >= a.bottom || r.bottom <= a.top ? 60 : 0) + Math.abs(r.top + r.height / 2 - a.top - a.height / 2) * 0.3 : (r.left >= a.right || r.right <= a.left ? 60 : 0) + Math.abs(r.left + r.width / 2 - a.left - a.width / 2) * 0.3;
    const score = far + side * 5;
    if (far > -4 && score < least) { least = score; best = b; }
  }
  if (!best) return true;
  if (load) { aim = +best.dataset.celda < 100 ? "cell" + best.dataset.celda : +best.dataset.celda < 300 ? "wear" + (best.dataset.celda - 100) : "grid" + (best.dataset.celda - 300); tell(8, 0, 0, 0, `mv${load}-${best.dataset.celda}`); } else best.focus();
  return true;
};
addEventListener("keydown", (v) => { if (steer(v)) return; if (/^(Space|Enter)$/.test(v.code) && /^(BUTTON|A)$/.test(v.target.tagName)) return; // ahí la tecla aprieta el botón
  if (!v.repeat && !v.metaKey && !v.ctrlKey) tell(5, 0, 0, +(v.target.tagName === "INPUT"), v.code); });
addEventListener("keyup", (v) => tell(6, 0, 0, 0, v.code));
if (stops.length) {
  // Qué sección está en el medio de la pantalla, con decimales entre una y la que sigue
  const scroll = () => { const c = stops.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2; }); let i = 0; while (i < c.length - 2 && c[i + 1] <= 0) i++; tell(12, Math.min(Math.max(i - c[i] / (c[i + 1] - c[i]), 0), c.length - 1)); };
  addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", scroll); scroll();
}
addEventListener("blur", () => tell(7));
// Los botones de juego (data-ya) responden al apoyar, no al soltar. Van por el toque y no por el clic: con un pulgar en la
// palanca, el teléfono no manda clics del otro. Frenar el toque evita además que el clic caiga en el panel recién abierto
const press = (v) => {
  const b = v.target.closest?.("button[data-ya]"); if (!b) return;
  if (v.type === "touchstart") v.preventDefault(); else if (v.pointerType === "touch" || v.button) return;
  b.dataset.hold = ""; setTimeout(() => delete b.dataset.hold, 130); tell(8, 0, 0, 0, b.id);
};
addEventListener("touchstart", press, { passive: false }); addEventListener("pointerdown", press);
// Lo del inventario se arrastra, con mouse o con el dedo: a otro lugar, o afuera de todos para dejarlo en el piso
let lift, twice = "", when = 0, moved = false;
const under = (v) => document.elementFromPoint(v.clientX, v.clientY)?.closest("#panel [data-celda]");
addEventListener("pointerdown", (v) => { moved = false; const b = v.target.closest?.("[data-lleva]"); if (b && !v.button && !lift) lift = { k: b.dataset.lleva, id: v.pointerId, x: v.clientX, y: v.clientY, b }; });
addEventListener("pointermove", (v) => {
  if (!lift || v.pointerId !== lift.id) return;
  if (!lift.ghost) {
    if (Math.hypot(v.clientX - lift.x, v.clientY - lift.y) < 6) return;
    lift.ghost = Object.assign(new Image(), { id: "ghost", src: lift.b.querySelector("img").src }); lift.ghost.style.width = lift.b.offsetWidth * 1.1 + "px";
    document.getElementById("panel").append(lift.ghost); lift.b.classList.add("lifted");
  }
  lift.ghost.style.left = v.clientX + "px"; lift.ghost.style.top = v.clientY + "px";
  const to = under(v); if (to !== lift.to) { lift.to?.classList.remove("to"); lift.to = to; if (to !== lift.b) to?.classList.add("to"); }
});
const letGo = (v) => {
  const l = lift; if (!l || v.pointerId !== l.id) return; lift = undefined; if (!l.ghost) return;
  moved = true; l.ghost.remove(); l.to?.classList.remove("to"); l.b.classList.remove("lifted");
  if (v.type !== "pointerup") return;
  const to = under(v)?.dataset.celda;
  // Entre dos lugares, o sobre un botón, no pasa nada: solo se tira afuera de la grilla
  if (to !== undefined) { if (to !== l.k) tell(8, 0, 0, 0, `mv${l.k}-${to}`); }
  else if (!document.elementFromPoint(v.clientX, v.clientY)?.closest(".cells, .grid, button:not(#drop)")) tell(8, 0, 0, 0, "out" + l.k);
};
addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
// Empezar de nuevo pide dos toques
const again = (b) => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "¿Borrar la partida? Tocá otra vez"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Empezar de nuevo"; }, 4000); return; }
  gone = rest = true; try { delete localStorage[KEY]; delete localStorage[KEY + "Mapa"]; delete localStorage[KEY + "Refugio"]; } catch {} location.assign("?mapa=valle&juego=1" + extra);
};
addEventListener("click", (v) => { const b = v.target.closest?.("button");
  // Tocar fuera de la ventana del inventario la cierra, salvo que recién haya soltado algo ahí
  if (v.target.id === "panel" && v.target.className === "pack" && !moved) return tell(8, 0, 0, 0, "close");
  if (!b) return;
  if (b.dataset.ya !== undefined && v.detail) return; // ya respondió al apoyar; sin detail es el teclado
  if (b.dataset.lleva) {
    if (moved) return void (moved = false); // recién lo soltó: no fue un clic
    const now = performance.now(), again = twice === b.id && now - when < 400; twice = again ? "" : b.id; when = now;
    if (again) return tell(8, 0, 0, 0, "quick" + b.dataset.lleva);
  }
  if (b.id === "again") return again(b);
  if (b.id === "full") return void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {}));
  // Los shaders cambian con la calidad: hay que volver a armar el mundo, en el mismo lugar
  if (b.id === "quality") { save("graficos", e.world_peek(world, 1, 30) ? "0" : "1"); return location.assign(self); }
  tell(8, 0, 0, 0, b.id); });
document.documentElement.classList.toggle("can", !!document.fullscreenEnabled);
document.addEventListener("fullscreenchange", () => { const b = document.getElementById("full"); if (b) b.textContent = document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa"; });
document.addEventListener("gesturestart", (v) => v.preventDefault()); // el iPhone agranda la página al pellizcar
addEventListener("input", (v) => tell(9, +v.target.value, 0, 0, v.target.id));
// Recién se corre el telón cuando el primer cuadro ya está en la pantalla
const reveal = () => { advance(1, "Listo"); cover.classList.add("fin"); setTimeout(() => cover.remove(), 700); };
let curtain = cover ? 3 : 0;
(function frame(now) { requestAnimationFrame(frame); if (curtain && !--curtain) reveal(); if (rest) return; e.world_frame(world, 1, now, canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, devicePixelRatio, +(document.visibilityState === "visible")); })(performance.now());
window.__peek = (i) => e.world_peek(world, 1, i);
window.__quest = (i) => e.world_quest(world, 1, i);
window.__fort = (i) => e.world_fort?.(world, 1, i);
window.__go = (h) => e.world_go(world, 1, words, put(mode + h));
// Volver atrás con el navegador puede traer la página congelada, con la partida vieja
if (game) addEventListener("pageshow", (v) => { if (v.persisted) location.reload(); });
