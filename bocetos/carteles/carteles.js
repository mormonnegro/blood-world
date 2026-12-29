// Los diez carteles. Cada uno es un solo elemento, como #goal en el juego: cambia de clase (big, set, done) y el resto es CSS.
const M6 = { k: 6, title: "Construí el banco de trabajo", text: "Con el banco pegás el doble y talás más rápido. Juntá lo que falta.", need: [{ f: "chatarra", n: "Chatarra", h: 6, t: 6 }, { f: "madera", n: "Madera", h: 1, t: 4 }], gift: "2 vendas", makes: "banco", before: "Guardá algo en el cofre" };
const M7 = { k: 7, title: "Hacete algo para protegerte", text: "Un casco se hace a mano, en la fogata. Juntá la chatarra que falta.", need: [{ f: "chatarra", n: "Chatarra", h: 0, t: 5 }], gift: "", makes: "casco", before: "Construí el banco de trabajo" };
const READY = "Ya tenés todo. Andá a la fogata y tocá Construir.";
const pic = (f, c = "") => `<img src="img/${f}.webp" alt="" class="${c}">`;
// Tantas marcas como haga falta juntar; las que ya están llevan "on"
const pips = (q, i, draw = () => "", tag = "i") => Array.from({ length: q.t }, (_, j) => `<${tag} class="p" data-p="${i},${j}">${draw(j)}</${tag}>`).join("");
const each = (m, f) => m.need.map(f).join("");
const count = (q, i) => `<b data-c="${i}"></b>`;
const prize = (m) => m.gift ? `<p class="pr">Premio: ${m.gift}</p>` : "";
const fold = (inner) => `<div class="fold"><div>${inner}</div></div>`;
// Dos renglones parejos para los que van en tiras
const halves = (t) => { const w = t.split(" "); let a = ""; while (w.length && (a + w[0]).length <= t.length * 0.62) a += w.shift() + " "; return [a.trim(), w.join(" ")]; };
const stroke = (j) => j % 5 === 4 ? `<svg viewBox="0 0 60 34"><path d="M2 27 C18 21 40 12 57 6"/></svg>` : `<svg viewBox="0 0 14 34"><path d="M${8 - j % 2} 3 C${6 + j % 3} 13 ${8 - j % 3} 22 ${5 + j % 2} 31"/></svg>`;

const ALTS = [
  ["Solo letra", "El título va escrito directo sobre el juego, sin caja. Cada tronco apagado es uno que falta.", (m) =>
    `<p class="no">Misión ${m.k} de 11</p><h3><span>${m.title}</span></h3>${fold(`<p class="tx" data-t></p>${prize(m)}`)}<div class="need">${each(m, (q, i) => `<span class="n" data-n="${i}">${pips(q, i, () => pic(q.f))}</span>`)}</div><p class="fin">Misión cumplida${m.gift ? `. Ganaste ${m.gift}` : ""}</p>`],
  ["Franja de punta a punta", "Ocupa todo el ancho y se agranda cuando hay algo nuevo. Después queda finita y no tapa nada.", (m) =>
    `<div class="in"><b class="no">${m.k}<small>/11</small></b><div class="t"><h3>${m.title}</h3>${fold(`<p class="tx" data-t></p>${prize(m)}`)}</div><div class="need">${each(m, (q, i) => `<span class="n" data-n="${i}">${pic(q.f)}<em>${q.n}</em>${count(q, i)}<span class="ps">${pips(q, i)}</span></span>`)}</div><p class="listo" data-t></p></div><div class="fin"><h3>Misión cumplida</h3>${m.gift ? `<p>${pic("vendas")}Ganaste ${m.gift}</p>` : ""}</div>`],
  ["Subtítulo", "Como los subtítulos de una película: abajo, cerca de donde ya estás mirando. Sirve para leer sin sacar los ojos del juego.", (m) =>
    `<p class="l1"><span>${m.title}</span></p><p class="l2 tx"><span data-t></span></p><p class="l3"><span class="pr">Misión ${m.k} de 11</span>${each(m, (q, i) => `<span class="n" data-n="${i}">${q.n} ${count(q, i)}<i class="ps">${pips(q, i, () => "", "u")}</i></span>`)}${m.gift ? `<span class="pr">Premio: ${m.gift}</span>` : ""}</p><p class="fin"><span>Misión cumplida.</span>${m.gift ? `<span class="g">Ganaste ${m.gift}.</span>` : ""}</p>`],
  ["Orden de trabajo", "Una hoja de taller sujeta con un broche. Cada cosa que juntás se marca con una cruz, y al terminar se sella.", (m) =>
    `<div class="hoja"><div class="cab"><span>Orden de trabajo</span><b>${m.k} de 11</b></div><h3>${m.title}</h3>${fold(`<p class="tx" data-t></p>`)}<div class="need">${each(m, (q, i) => `<div class="n" data-n="${i}">${pic(q.f)}<em>${q.n}</em><span class="ps">${pips(q, i, () => `<svg viewBox="0 0 20 20"><path d="M2 3 C8 8 13 13 19 18M18 1 C12 8 7 13 1 19"/></svg>`)}</span></div>`)}</div>${m.gift ? `<p class="gift">Premio: ${m.gift}</p>` : ""}<div class="sello">Cumplida</div></div><svg class="broche" viewBox="0 0 120 46"><path d="M44 16 V9 a9 9 0 0 1 9-9 h14 a9 9 0 0 1 9 9 v7" fill="none" stroke="#8c8f88" stroke-width="5"/><path d="M14 14 h92 l8 26 h-108 z" fill="#3a3e38"/><path d="M14 14 h92 l2 6 h-96 z" fill="#5d625a"/><path d="M6 40 h108 v6 h-108 z" fill="#23261f"/></svg>`],
  ["Libreta", "La libreta del mecánico: un palito por cada cosa que juntás, y la misión tachada cuando está hecha.", (m) =>
    `<div class="hoja"><p class="antes"><span>${m.before}</span></p><h3><b>${m.k}<small>de 11</small></b><span><i>${m.title}</i></span></h3>${fold(`<p class="tx" data-t></p>${prize(m)}`)}<div class="need">${each(m, (q, i) => `<div class="n" data-n="${i}"><em>${q.n}</em><span class="ps">${pips(q, i, stroke)}</span>${count(q, i)}</div>`)}</div><p class="fin">¡Listo!${m.gift ? ` Gané ${m.gift}` : ""}</p></div><i class="anillos"></i>`],
  ["Chapa pintada", "Una tapa de cajón militar colgada del borde de arriba, con letras de molde. Cuando cumplís, se da vuelta.", (m) =>
    `<i class="cable"></i><i class="cable"></i><div class="chapa"><div class="cara"><b class="no">${m.k}<small>de 11</small></b><div><h3>${m.title}</h3><div class="need">${each(m, (q, i) => `<span class="n" data-n="${i}">${pips(q, i, () => pic(q.f))}${count(q, i)}</span>`)}</div>${fold(`<p class="tx" data-t></p>${prize(m)}`)}</div></div><div class="cara dorso"><h3>Cumplida</h3>${m.gift ? `<p>Premio: ${m.gift}</p>` : ""}</div></div>`],
  ["Cinta y marcador", "Tiras de cinta de papel pegadas a la pantalla y escritas a mano. Al terminar se tachan y se despegan.", (m) =>
    `<b class="c no">${m.k}/11</b><h3>${halves(m.title).map((t) => `<span class="c">${t}</span>`).join("")}</h3><div class="need">${each(m, (q, i) => `<span class="c n" data-n="${i}">${q.n}<span class="ps">${pips(q, i)}</span></span>`)}</div><p class="c nota"><span data-t></span>${m.gift ? ` <span class="pr">Premio: ${m.gift}.</span>` : ""}</p><p class="c fin">¡Hecho!${m.gift ? ` + ${m.gift}` : ""}</p>`],
  ["Etiqueta en el lugar", "Cuelga de lo que tenés que ir a buscar: acá, el árbol. Cuando juntaste todo, se muda sola a la fogata.", (m) =>
    `<svg class="hilo" viewBox="0 0 90 90"><path d="M4 70 C24 74 50 62 74 32"/></svg><div class="sombra"><div class="eti"><p class="no">Misión ${m.k} de 11</p><h3>${m.title}</h3><div class="need">${each(m, (q, i) => `<div class="n" data-n="${i}">${pic(q.f)}<span class="ps">${pips(q, i)}</span>${count(q, i)}</div>`)}</div>${fold(`<p class="tx" data-t></p>${prize(m)}`)}<p class="ir">Construilo acá</p><p class="fin">Misión cumplida${m.gift ? `<br>Ganaste ${m.gift}` : ""}</p></div></div>`],
  ["Escalera de once", "Las once misiones son una regla al costado. El cartel baja un escalón con cada una, y ves cuánto te falta.", (m) =>
    `<div class="regla">${Array.from({ length: 11 }, (_, j) => `<i class="${j + 1 < m.k ? "ya" : j + 1 === m.k ? "hoy" : ""}"><u>${j + 1}</u></i>`).join("")}</div><div class="cartel"><p class="no">Misión ${m.k} de 11</p><h3>${m.title}</h3>${fold(`<p class="tx" data-t></p>${prize(m)}`)}<div class="need">${each(m, (q, i) => `<span class="n" data-n="${i}">${pic(q.f)}${count(q, i)}<span class="ps">${pips(q, i)}</span></span>`)}</div><p class="fin">Misión cumplida${m.gift ? `. Ganaste ${m.gift}` : ""}</p></div>`],
  ["Receta en la barra", "La misión vive al lado de tus cosas y usa las mismas casillas: lo que juntás de un lado, lo que vas a armar del otro.", (m) =>
    `<h3>${m.title}</h3>${fold(`<p class="tx" data-t></p>${prize(m)}`)}<div class="receta">${each(m, (q, i) => `<span class="n cas" data-n="${i}"><i class="sube"></i>${pic(q.f)}${count(q, i)}</span>`)}<svg class="fl" viewBox="0 0 30 30"><path d="M4 15h20M16 7l8 8-8 8"/></svg><span class="cas sale">${pic(m.makes, "sombra")}${pic(m.makes, "color")}</span></div><p class="no">Misión ${m.k} de 11</p><p class="fin">Misión cumplida</p>${m.gift ? `<p class="fin gana">Ganaste ${m.gift}</p><span class="regalo">${pic("vendas")}<b>+${m.gift.split(" ")[0]}</b></span>` : ""}`],
];

class Card {
  constructor(el, n) { this.el = el; this.n = n; }
  mission(m, have, enter) {
    const el = this.el, was = this.m?.k; this.m = m; this.have = m.need.map((q) => q.h); this.now = "big";
    el.innerHTML = ALTS[this.n - 1][2](m);
    // La escalera arranca desde el escalón de antes, para que se vea bajar
    el.style.setProperty("--k", enter ? (was && was < m.k ? was : m.k - 1) : m.k);
    el.className = `goal g${this.n} big${enter ? " enter" : ""}`; this.set(m.need.length - 1, have);
    if (enter) { el.offsetWidth; el.style.setProperty("--k", m.k); }
  }
  phase(v) { this.now = v; this.show(); }
  show(extra = "") { this.el.className = `goal g${this.n} ${this.now}${this.full ? " ready" : ""} ${extra}`; }
  wood(v) { this.set(this.m.need.length - 1, v, true); }
  set(i, v, hop) {
    const el = this.el, need = this.m.need, old = this.have[i]; this.have[i] = v;
    const all = need.reduce((n, q) => n + q.t, 0), got = this.have.reduce((n, h) => n + h, 0);
    this.full = got >= all; el.style.setProperty("--w", got / all);
    need.forEach((q, a) => {
      const row = el.querySelector(`[data-n="${a}"]`), h = this.have[a]; row.classList.toggle("full", h >= q.t); row.style.setProperty("--p", h / q.t);
      for (const c of el.querySelectorAll(`[data-c="${a}"]`)) c.textContent = `${h}/${q.t}`;
      if (hop && a === i && v > old) { row.classList.remove("up"); row.offsetWidth; row.classList.add("up"); }
    });
    for (const p of el.querySelectorAll("[data-p]")) { const [a, j] = p.dataset.p.split(",").map(Number), on = j < this.have[a]; p.classList.toggle("on", on); p.classList.toggle("hop", !!hop && on && a === i && j >= old); }
    const say = this.full ? READY : this.m.text; for (const t of el.querySelectorAll("[data-t]")) t.textContent = say;
    el.classList.toggle("ready", this.full);
  }
}
